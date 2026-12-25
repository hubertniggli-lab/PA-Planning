#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const TOC_PATH = path.join(ROOT, 'src', 'data', 'toc.json');
const CARDS_DIR = path.join(ROOT, 'anki', 'cards');
const DIST_DIR = path.join(ROOT, 'anki', 'dist');
const TSV_PATH = path.join(DIST_DIR, 'astronotes-anki.tsv');

const ANKI_URL = process.env.ANKI_CONNECT_URL || 'http://127.0.0.1:8765';
const ROOT_DECK = 'AstroNotes';
const NOTE_MODEL = process.env.ANKI_NOTE_MODEL || 'Basic';

const args = process.argv.slice(2);
const command = args.find((a) => !a.startsWith('--')) || 'export';
const skipCloudSync = args.includes('--no-sync');
const slugFlagIdx = args.indexOf('--slug');
const filterSlug = slugFlagIdx !== -1 ? args[slugFlagIdx + 1] : null;

function padChapter(num) {
  return String(num).padStart(2, '0');
}

function loadTocMap() {
  const toc = JSON.parse(fs.readFileSync(TOC_PATH, 'utf8'));
  const map = new Map();
  for (const chapter of toc.chapters) {
    const chNum = padChapter(chapter.number);
    const deckName = `${ROOT_DECK}::${chNum} ${chapter.title}`;
    for (const page of chapter.pages) {
      map.set(page.slug, {
        chapterNumber: chNum,
        chapterTitle: chapter.title,
        pageTitle: page.title,
        deckName,
      });
    }
  }
  return map;
}

function loadCards(tocMap) {
  if (!fs.existsSync(CARDS_DIR)) {
    throw new Error(`Cards directory not found: ${CARDS_DIR}`);
  }

  const files = fs
    .readdirSync(CARDS_DIR)
    .filter((f) => f.endsWith('.json'))
    .sort();

  const resolved = [];
  const seenIds = new Set();

  for (const file of files) {
    const slug = file.replace(/\.json$/, '');
    if (filterSlug && slug !== filterSlug) continue;

    const raw = JSON.parse(fs.readFileSync(path.join(CARDS_DIR, file), 'utf8'));
    const tocMeta = tocMap.get(slug);
    const deckName = tocMeta ? tocMeta.deckName : `${ROOT_DECK}::Unsorted`;
    const pageTag = tocMeta
      ? `astronotes::ch${tocMeta.chapterNumber}::${slug}`
      : `astronotes::${slug}`;

    for (const card of raw.cards ?? []) {
      if (!card.id || !card.front || !card.back) {
        throw new Error(`Invalid card in ${file}: id, front, and back are required.`);
      }
      const fullId = `${slug}:${card.id}`;
      if (seenIds.has(fullId)) {
        throw new Error(`Duplicate card ID "${fullId}" in ${file}`);
      }
      seenIds.add(fullId);

      const idTag = `astronotes::id::${slug}--${card.id}`;
      const tags = Array.from(
        new Set([
          'astronotes',
          pageTag,
          idTag,
          ...(card.tags ?? []),
        ]),
      );

      resolved.push({
        id: fullId,
        idTag,
        slug,
        deckName,
        front: card.front.trim(),
        back: card.back.trim(),
        tags,
      });
    }
  }

  return resolved;
}

function escapeTsvField(value) {
  return value.replace(/\t/g, ' ').replace(/\r?\n/g, '<br>');
}

function exportTsv(cards) {
  fs.mkdirSync(DIST_DIR, { recursive: true });
  const lines = [
    '#separator:tab',
    '#html:true',
    `#notetype:${NOTE_MODEL}`,
    '#deck column:3',
    '#tags column:4',
  ];

  for (const card of cards) {
    lines.push(
      [
        escapeTsvField(card.front),
        escapeTsvField(card.back),
        escapeTsvField(card.deckName),
        escapeTsvField(card.tags.join(' ')),
      ].join('\t'),
    );
  }

  fs.writeFileSync(TSV_PATH, `${lines.join('\n')}\n`, 'utf8');

  const decks = new Map();
  for (const c of cards) {
    decks.set(c.deckName, (decks.get(c.deckName) ?? 0) + 1);
  }

  console.log(`Exported ${cards.length} Anki cards -> ${path.relative(ROOT, TSV_PATH)}`);
  for (const [deck, count] of decks.entries()) {
    console.log(`  - ${deck}: ${count} cards`);
  }
}

async function ankiInvoke(action, params = {}) {
  const res = await fetch(ANKI_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, version: 6, params }),
  });
  if (!res.ok) {
    throw new Error(`AnkiConnect HTTP ${res.status}: ${res.statusText}`);
  }
  const payload = await res.json();
  if (payload.error) {
    throw new Error(`AnkiConnect "${action}" error: ${payload.error}`);
  }
  return payload.result;
}

async function syncAnkiConnect(cards) {
  try {
    const version = await ankiInvoke('version');
    console.log(`Connected to AnkiConnect v${version} at ${ANKI_URL}`);
  } catch (err) {
    console.error(`Could not connect to AnkiConnect at ${ANKI_URL}.`);
    console.error('Make sure Anki Desktop is running with the AnkiConnect add-on (2055492159) installed.');
    console.error(`Details: ${err.message}`);
    process.exit(1);
  }

  const decks = Array.from(new Set(cards.map((c) => c.deckName)));
  for (const deck of decks) {
    await ankiInvoke('createDeck', { deck });
  }

  let added = 0;
  let updated = 0;

  for (const card of cards) {
    const existingIds = await ankiInvoke('findNotes', {
      query: `tag:"${card.idTag}"`,
    });

    if (existingIds.length > 0) {
      const noteId = existingIds[0];
      await ankiInvoke('updateNoteFields', {
        note: {
          id: noteId,
          fields: {
            Front: card.front,
            Back: card.back,
          },
        },
      });
      await ankiInvoke('updateNoteTags', {
        note: noteId,
        tags: card.tags,
      });
      const cardIds = await ankiInvoke('findCards', {
        query: `nid:${noteId}`,
      });
      if (cardIds.length > 0) {
        await ankiInvoke('changeDeck', {
          cards: cardIds,
          deck: card.deckName,
        });
      }
      updated += 1;
    } else {
      await ankiInvoke('addNote', {
        note: {
          deckName: card.deckName,
          modelName: NOTE_MODEL,
          fields: {
            Front: card.front,
            Back: card.back,
          },
          tags: card.tags,
          options: {
            allowDuplicate: false,
          },
        },
      });
      added += 1;
    }
  }

  console.log(`AnkiConnect sync complete: ${added} added, ${updated} updated across ${decks.length} deck(s).`);

  if (!skipCloudSync) {
    console.log('Triggering AnkiWeb cloud sync...');
    await ankiInvoke('sync');
    console.log('AnkiWeb sync finished.');
  }
}

async function main() {
  const tocMap = loadTocMap();
  const cards = loadCards(tocMap);

  if (command === 'export') {
    exportTsv(cards);
  } else if (command === 'sync') {
    await syncAnkiConnect(cards);
  } else {
    console.error(`Unknown command "${command}". Use "export" or "sync".`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
