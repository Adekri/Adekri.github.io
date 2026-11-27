# Adekri

Osobní web: matematika, psaní a vývoj. Čisté HTML, CSS a JavaScript – nic se nesestavuje, nic se neinstaluje.

## Spuštění

Otevři složku ve VS Code a spusť `index.html` přes rozšíření **Live Server** (pravým tlačítkem → *Open with Live Server*).
Stránky jdou otevřít i přímo v prohlížeči, Live Server ale sám obnovuje stránku po každém uložení.

## Struktura

```
adekri/
├── index.html                  úvodní stránka
├── assets/
│   ├── css/style.css           všechny společné styly (barvy a písma nahoře v :root)
│   ├── js/site.js              „Jsem ___“ automat + záložky
│   └── img/                    společné obrázky
├── clanky/
│   └── zlomky-jako-kroky-po-schodech.html   vzor článku
└── dev/
    └── obsidian-supernote/     jeden projekt = jedna složka
        ├── index.html          stránka projektu
        ├── flow-demo.js        vlastní prezentační komponenta projektu
        ├── img/                snímky a videa projektu
        └── soubory/            soubory ke stažení (zip, plugin…)
```

## Jak přidat…

**Článek** – zkopíruj soubor v `clanky/`, přejmenuj ho (malá písmena, bez diakritiky, slova oddělená pomlčkou), přepiš obsah a přidej řádek do seznamu „Poslední stránky“ v `index.html`.

**Projekt** – zkopíruj celou složku `dev/obsidian-supernote/`, přejmenuj ji a uprav `index.html`. Prezentační komponentu (`flow-demo.js`) nahraď vlastní – každý projekt může mít úplně jinou (hru, demo, galerii). Pak přidej lístek do sekce Dev v `index.html`.

**Novou verzi ke stažení** – soubor dej do `soubory/`, na stránce projektu přidej řádek `.release` nahoru a uprav odkazy v modrém rámečku „Nejnovější verze“.

**Snímek ke kroku v „Jak to funguje“** – ulož ho do `img/` a ke kroku přidej `data-media="img/nazev.png"` (funguje i `.mp4`).

## Úpravy vzhledu

- Barvy, písma a stíny: proměnné na začátku `assets/css/style.css`.
- Slova za „Jsem“: atribut `data-words` v `index.html`.
- Rychlost točení: konstanty na začátku `assets/js/site.js`.

## Až bude článků hodně

Hlavička a patička se teď opakují v každém souboru. Až to začne obtěžovat (zhruba od desítky článků), vyplatí se přejít na generátor statických stránek – např. **Astro** nebo **Eleventy**. Styly i struktura složek se dají převzít skoro beze změny.
