# Hjertestarternes blinde vinkler

Hvor lang tid går der i Danmark, før en person med hjertestop får det første stød, og hvor bør de næste
hjertestartere stå? Alle borgere måles med samme målestok: den korteste af at hente nærmeste døgntilgængelige
hjertestarter og ambulancen fra nærmeste af landets 186 ambulancebaser. Forslagene fordeles mellem by og land i
samme forhold som hjertestoppene sker, så resultatet ikke skævvrides mod de tætteste byområder.

**Interaktivt kort:** https://ewing310.github.io/hjertestarter-optimering-placering/
(også i `docs/index.html`; ortofoto kan slås til og fra)

## Hovedresultater (data hentet 19.11.2026)

Danmark opdelt efter EU's urbaniseringsgrad (DEGURBA, GHSL-SMOD 2025):

| | By (bykerner) | Mindre by/forstad | Land |
|---|---:|---:|---:|
| Indbyggere | 1,88 mio. | 2,04 mio. | 2,12 mio. |
| Andel af forventede hjertestop 2036 | 26,8 % | 36,1 % | 37,1 % |
| Median afstand til døgntilgængelig hjertestarter | 134 m | 178 m | 406 m |
| Bor ≤100 m fra en | 34,2 % | 22,4 % | 9,4 % |
| Bor ≤500 m fra en | 99,3 % | 97,0 % | 56,0 % |
| Median responstid for ambulance (model) | 5,9 min | 6,2 min | 8,7 min |
| Median tid til første stød | 5,2 min | 6,2 min | 9,0 min |
| Overlevelse ved stødbar rytme (model) | 33,1 % | 31,3 % | 24,6 % |

Beboere på landet venter i median 1,7 gange så længe på første stød som i bykernerne, og 44 % har ingen
døgntilgængelig hjertestarter inden for 500 m.

**Den samlede plan:** opgradér 1.000 eksisterende hjertestartere, og opstil derefter 2.000 nye dér, hvor
opgraderingerne ikke rækker. Det giver ifølge modellen **23,2 ekstra overlevere pr. år** i 2036: 5,2 fra opgraderingerne og 18,0 fra
de nye.

| Nye (efter opgraderingerne) | By | Mindre by | Land | Overlevere pr. år, nye | Overlevere pr. år, hele planen |
|---:|---:|---:|---:|---:|---:|
| 100 | 27 | 36 | 37 | 1,9 | 7,1 |
| 500 | 134 | 181 | 185 | 6,7 | 11,8 |
| 1.000 | 268 | 361 | 371 | 11,1 | 16,3 |
| 2.000 | 536 | 722 | 742 | 18,0 | 23,2 |

- **Koordineringen betyder noget:** de tidligere to lister blev lavet hver for sig og løste delvist de samme huller.
  Med samme antal tiltag gav de 22,1 overlevere pr. år mod 23,2 nu.
- **Forudsætningen:** de nye placeringer regner med, at opgraderingerne bliver lavet. Opstilles kun de 2.000 nye fra
  listen, er effekten 18,8 pr. år mod 19,5, hvis listen var optimeret alene.
- **Fordelingen koster lidt:** 2.000 nye uden opgraderinger giver 19,5 overlevere pr. år med krav om fordeling mellem
  by og land og 19,8 uden, altså 1,8 % mere.
- **Offentlige steder:** 3.789 stationer, indkøbscentre, skoler og idrætsanlæg har ingen registreret
  hjertestarter inden for 100 m.
- **Fremtid:** risikoen vokser mest frem mod 2036 i Horsens, Silkeborg, Brøndby, Høje-Taastrup og København (+15 %).

## Metode

1. **Befolkning.** GHSL GHS-POP 2025 (100 m) delt i 50 m-celler og kalibreret pr. kommune til Danmarks Statistik
   FOLK1A (2026K4), i alt og 60+. GHSL fordeler beboerne efter bygningsvolumen og giver derfor store haller
   beboere. Celler i industri-, havne-, jernbane- og militærområder og råstofgrave fra OpenStreetMap fjernes derfor
   (378.000 beboere, 6 %), medmindre OSM har en boligbygning i cellen. Kalibreringen fordeler dem på kommunens
   øvrige celler. Butiks- og erhvervszoner fjernes ikke, da de i bymidterne også dækker lejligheder. Andelen 60+ lokalt kommer fra Meta HRSL 2020, udglattet pr. H3-celle (~0,7 km²).
2. **Risiko.** Ca. 5.000 hjertestop uden for hospital pr. år fordeles på beboerne; personer 60+ vægtes 7 gange
   højere. Risikoen i 2036 skaleres pr. kommune med DST's befolkningsfremskrivning (FRKM126).
3. **Tid til første stød** for hver beboer = den korteste af
   - at hente nærmeste døgntilgængelige hjertestarter: 2 min + tur/retur med 110 m/min og ruteomvej 1,3
     (inkl. aflåste skabe, hvor 112 oplyser koden), og
   - ambulancen: 2 min fra kollaps til opkald og fra ankomst til stød + responstiden fra nærmeste ambulancebase
     (se nedenfor).
4. **Overlevelse** ved stødbar rytme følger Valenzuela et al. (*Circulation* 1997):
   logit = 0,260 − 0,106·(tid til HLR) − 0,139·(tid til stød), med HLR efter 2 min. 25 % af hjertestop antages stødbare.
5. **Optimering.** Hvert nyt sted vælges, så den samlede forventede overlevelse stiger mest (grådig facility location
   med lazy evaluation; målfunktionen er submodulær). Forslagene fordeles mellem by, mindre by og land efter
   klassernes andel af hjertestoppene i 2036, så ethvert top-N udsnit har den fordeling. Opgraderinger vælges først, og de
   nye steder vælges ud fra den dækning, opgraderingerne giver. Kandidater er alle beboede 50 m-celler og navngivne
   offentlige steder fra OpenStreetMap.
6. **Følsomhed.** Skaleres responstiden med 0,8 eller 1,2, går 77–83 % af de første 500 nye steder
   igen inden for 200 m, og 91–93 % af opgraderingerne er de samme.

### Ambulancen

- **Baser.** 186 ambulancebaser i alle fem regioner fra regionernes og operatørernes egne oversigter
  (`data/raw/ambulancebaser.csv`, kilde pr. række), inkl. fremskudte baser. 121 er geokodet på adresse og 10 på
  vejnavn mod adresserne i OpenStreetMap. 55 kendes kun på byniveau (Region Sjælland og Hovedstadens fremskudte
  baser) og ligger i bymidten.
- **Køretid.** Vejnet og færgeruter fra OpenStreetMap (4,3 mio. knuder) med skiltet hastighed eller en standard
  pr. vejtype. Køretiden fra nærmeste base til hver beboet 50 m-celle findes med multi-source Dijkstra.
- **Kalibrering.** Ambulancen holder ofte ikke på basen, så køretiden bruges kun som afstandsmål:
  median responstid = 3,6 min + 0,61 · køretid, med log-normal spredning (σ = 0,36) fra gang til gang.
  Konstanterne er fittet, så modellen rammer regionernes målte andel af kørsel A fremme inden for 5, 10 og 15 min
  (Danske Regioner, 2025) og andelen inden for 15 min i hver af Region Syddanmarks 22 kommuner (2025–26).
  Afvigelsen er 3,8 %-point i gennemsnit (`output/ambulance_kalibrering.csv`). Samme formel gælder i by og på land.
- **Sammenlignet med den tidligere antagelse** (6 / 8 / 11 min i by / mindre by / land) giver data 5,9 / 6,2 /
  8,7 min. Landområderne er altså hurtigere dækket end antaget, mens forskellene inden for hver klasse nu er med.

## Forbehold

- Ambulancetiden er den typiske responstid for stedet, ikke den enkelte udrykning. Responstider pr. adresse er ikke
  offentlige, så modellen er kalibreret mod regions- og kommunetal. Modellen rammer de 10-minutters andele lidt for
  højt i Nord-, Midtjylland og Sjælland og Sønderborg Kommune for lavt (formentlig en enhed på Nordals, der ikke
  står på listen).
- På små øer uden bro (Anholt, Endelave, Sejerø, Femø, Orø m.fl.) regnes ambulancen med færge. Her er akutlægehelikopteren
  og lokale førstehjælpere ofte hurtigere. Ca. 5.300 beboere har en modelleret responstid over 20 min.
- Afstande er luftlinje gange en fast omvejsfaktor. Modellen antager, at nogen henter hjertestarteren, når den er
  hurtigere end ambulancen. Det gælder både tilskuere og Hjerteløbere.
- Befolkningen er bopælsbefolkning: hvor folk bor, ikke hvor de arbejder eller handler. Ca. 3/4 af hjertestop sker
  i hjemmet. Steder med mange besøgende vises særskilt, men arbejdspladser i industriområder er ikke med.
- Arealtyperne fra OpenStreetMap er frivilligt indtastede. Et nyt boligkvarter på en gammel industrigrund, som
  stadig står som industri i OSM, mister sine beboere i modellen.
- Registrets positioner og åbningstider er indberettet af ejerne og kan være forældede.
- Et forslag er et søgeområde på ca. 100 × 100 m. Den endelige placering kræver lokal vurdering.

## Output

| Fil | Indhold |
|---|---|
| `output/forslag_nye_hjertestartere.csv` | 2.000 prioriterede placeringer (efter opgraderingerne) med område, kommune, værtssted, effekt og anbefaling |
| `output/forslag_goer_doegnaaben.csv` | 1.000 eksisterende hjertestartere, der bør gøres døgntilgængelige eller genaktiveres |
| `output/offentlige_steder_uden_hjertestarter.csv` | Offentlige steder med mange besøgende uden hjertestarter ≤100 m |
| `output/by_og_land.csv` | Adgang, ambulancetid og overlevelse pr. urbaniseringsgrad |
| `output/ambulance_kalibrering.csv` | Målte og modellerede andele fremme inden for 5/10/15 min |
| `output/kommuner_ranking.csv` | Alle 98 kommuner |
| `output/summary.json` | Nøgletal |
| `docs/index.html` | Interaktivt kort (GitHub Pages) |

## Datakilder

| Kilde | Brug |
|---|---|
| Dansk Hjertestarterregister (hjertestarter.dk) | Position og tilgængelighed for hjertestartere |
| GHSL GHS-POP E2025 og GHS-SMOD E2025 (EU JRC) | Befolkning og urbaniseringsgrad |
| Meta High Resolution Settlement Layer 2020 (HDX) | Andel 60+ |
| Danmarks Statistik FOLK1A og FRKM126 | Befolkning 2026K4 og fremskrivning til 2036 |
| Kontur Population 2023 | Maske mod nabolande |
| OpenStreetMap (Geofabrik) | Værtssteder, offentlige steder, industriområder, vejnet, færger og adresser til geokodning |
| Regionerne, Præhospitalet, Præhospital Syd, BeredskabsInfo | Ambulancebaser (`data/raw/ambulancebaser.csv`) |
| Danske Regioner, Region Syddanmark | Målte responstider pr. region og pr. syddansk kommune |
| geoBoundaries ADM2 | Kommunegrænser |
| Esri World Imagery | Ortofoto i kortet |

## Genkørsel

```bash
uv venv --python 3.13 .venv && uv pip install --python .venv/bin/python -r requirements.txt
# Rå data lægges i data/raw (se docstrings i src/ for kilder og URL'er):
#   kontur_population_DK_20231101.gpkg, hrsl/*.csv, ghsl/*.tif, ghsl_smod/*.tif,
#   denmark-latest.osm.pbf, kommuner.geojson
./run_all.sh
.venv/bin/python -m pytest -q
```

Kode i `src/`: `fetch_aeds`, `fetch_osm`, `landuse`, `population`, `projection`, `urbanization`, `ambulance`,
`road_network`, `ems_model`, `survival`, `fair_optimize`, `placement`, `analysis`, `web_export`.

Siden samles af `src/web/template.html`, `styles.css`, `app.js` og `src/web/vendor`. Farver og former følger
sikkerhedsskiltene: grøn firkant = findes, gul trekant = opgradér, blå cirkel = opstil ny, rød = tid til første stød.
Et link til én kommunes plan ser sådan ud: `…/#kommune=Vejen&vis=new`.

## Licens

Koden er MIT-licenseret (se `LICENSE`). Data tilhører de respektive kilder: hjertestarterdata © TrygFonden /
Dansk Hjertestarterregister, GHSL © EU JRC, Danmarks Statistik, © OpenStreetMap-bidragydere (ODbL), Esri. Skrifttypen Schibsted Grotesk er
udgivet under SIL Open Font License.
