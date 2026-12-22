# FLUE KCD-9 data guide

## Source and use

[Statistics Korea notice 2025-299](https://mods.go.kr/boardDownload.es?bid=107&list_no=437419&seq=1) made KCD-9 effective on January 1, 2026. The [KSSC revisions board](https://kssc.mods.go.kr:8443/ksscNew_web/kssc/common/CommonBoardList.do?gubun=2&strCategoryNameCode=003&strBbsId=kcdtnr&categoryMenu=011&top_menu=3&sub_menu=351) checked on December 22, 2026 KST listed the [third correction of December 23, 2025](https://kssc.mods.go.kr:8443/ksscNew_web/kssc/common/CommonBoardView.do?gubun=2&strCategoryNameCode=003&strBbsId=kcdtnr&categoryMenu=011&top_menu=3&sub_menu=351&nttId=1354) as the most recent errata. Its later September 2026 posts are coding guidance and examples. [HIRA's December 30 notice](https://www.hira.or.kr/rc/drug/insuadtcrtr/bbsView.do?brdBltNo=53051&brdScnBltNo=4&pgmid=HIRAA030069000400) confirms the third correction.

- 국가데이터처, 제9차 한국표준질병ㆍ사인분류 DB masterfile_251223, 2025. The [KSSC copyright page](https://kssc.mods.go.kr:8443/ksscNew_web/kssc/common/copyright.do?gubun=1&top_menu=46&main_menu=759&sub_menu=0&sub2_menu=0) identifies [KOGL Type 3](https://www.kogl.or.kr/info/licenseType3.do) for this resource. Attribution is required and modifications are restricted. Keep the workbook intact. FLUE uses a local lookup index with original labels and separate FLUE mappings. Do not distribute a reformatted workbook or republish a derived database under the HIRA license. Before external distribution, confirm permission for the planned presentation and any format conversion with KSSC.
- 건강보험심사평가원, [상병마스터_20260331](https://www.data.go.kr/data/15067467/fileData.do), published November 17, 2026 according to the [official metadata](https://www.data.go.kr/catalog/15067467/fileData.json). [KOGL Type 1](https://www.kogl.or.kr/info/licenseType1.do) allows reuse and adaptation with attribution. HIRA contributes additional terms and [external-cause activity codes](https://www.hira.or.kr/rc/drug/insuadtcrtr/bbsView.do?brdBltNo=53043&brdScnBltNo=4&pgmid=HIRAA030069000400). Claim flags are not clinical recommendations.
- The checked URLs, release identity and SHA-256 digests are in [release.json](release.json). These digests pin the original downloads. They are not signatures from the agencies. Additional common names and search-only spellings include their own source references in [community.json](community.json). FLUE is responsible for the crosswalk. The agencies have not endorsed it.

## Import

### Public hosting

Use the HIRA edition for public deployments. It reads only the [HIRA KCD-9 master](https://www.data.go.kr/data/15067467/fileData.do), distributed under KOGL Type 1. FLUE groups the 44,846 code records into 22 chapters and 253 navigation ranges using the available prefixes. The 957-entry KSSC morphology appendix and workbook heading text stay out of the public edition. The 5,742 review pages and all 13,385 code links match the local edition. Non-primary categories are checked separately from HIRA's claims flags.

Set `FLUE_CATALOG_EDITION=hira-public` on the Next.js server. For hosted Postgres, use the session pooler or a direct connection with TLS. With a trusted operator's libpq environment configured for the intended project, apply the repository Supabase migrations first, then run the following commands.

```sh
python scripts/kcd.py --hira-public --download --dry-run
python scripts/kcd.py --hira-public --apply
```

For a read-only deployment without database settings, use `python scripts/kcd.py --hira-public --download --export-public` before building. Include the generated, Git-ignored `data/kcd/hira-public.json.gz` in the server build. This snapshot is generated directly from public data and FLUE policies. It contains no member data and is never sent to the browser in full. A configured Supabase client always takes precedence. When deploying the database-backed edition, enable confirmed email signup and configure a production mail provider and the auth redirects described in the [application guide](../../README.md).

### Local full reference edition

Run from the repository root with Python 3.10+ and the Docker CLI for local Supabase. A fresh `supabase start` applies the schema. Existing local installations can use `supabase migration up --local`. No reset is needed. The migration is compatible with the 20-entry dataset before loading KCD.

```sh
python scripts/kcd.py --download
python scripts/kcd.py --container supabase_db_flue --dry-run
python scripts/kcd.py --container supabase_db_flue --apply
```

The first command only downloads missing inputs and validates them. Without network access, place the original files in `.kcd/kcd.xlsx` and `.kcd/hira.csv`. Use `--cache` for another private directory. A mismatch stops the import before parsing. The workbook reader uses cached XML values. The CSV reader strictly decodes CP949. PostgreSQL derives normalized NFKC search keys without rewording the labels.

A database dry run performs the transaction and rolls back. The apply step uses the same COPY stream with a final commit. Omit `--container` to use a trusted operator's local `psql` with its PG connection settings. Check the target first. Credentials stay out of application code. The loader needs access to the private schema and must never run as a public request handler.

Check `.kcd/dry-run.json` and `.kcd/import.json`. The database section records actual insertions, previously existing entries and published totals. The release stores the source manifest, mapping rules, counts and a dataset fingerprint. Importing an identical release again added zero rows in the regression run. Conflicting slugs, codes, common names, source totals and changed or retired release identities stop the transaction. Existing condition rows, publication states, health versions, review data, profiles, points, causes and symptoms are never rewritten.

## Reconciliation for the pinned release

| Record type | Rows |
| --- | ---: |
| Chapters | 22 |
| Intermediate range groups | 16 |
| Blocks | 267 |
| Three-character categories | 2,084 |
| Four-character subcategories | 12,506 |
| Five-character detail | 6,115 |
| Six-character detail | 572 |
| **Main classification** | **21,582** |
| Separate morphology appendix | 957 |
| Additional HIRA activity codes | 23,569 |
| **Total searchable records** | **46,108** |

The main sheet has 21,571 flagged headings, ten additional titled ranges and one unflagged E05.5 subcategory independently confirmed by HIRA. Six U-code ranges have a headword but no level. They are retained as intermediate groups. E11.51 is a five-character detail. U78, U79, U86 and U87 have no standalone category rows. Their subcategories attach to the enclosing range. Seven single-code blocks have the same code as a category. Level-qualified keys keep both intact. Instructional rows, exclusion notes and coding templates do not create extra diseases.

All 44,846 distinct HIRA codes are accounted for. Of 78,197 CSV rows, 33,351 repeat a code. Additional names are indexed as terms with two identical repeated name pairs deduplicated. All 957 morphology identifiers remain in a separate navigation root. FLUE never infers a primary tumor site or diagnosis from morphology.

## Review eligibility

The original release used a short list of 202 selected units alongside FLUE's 20 original pages. The `+community.2` revision evaluates the entire pinned classification. On a seeded database with all original pages published, **5,742 pages** are reviewable, including four original symptom pages. FLUE’s type filters now show 3,548 diseases, 997 conditions, 1,193 injuries and 4 symptoms. An upgrade from the first release adds 5,520 pages. The original allergic conjunctivitis page retains its URL without a forced code match.

| Review units | Pages |
| --- | ---: |
| Original FLUE entries | 20 |
| KCD categories | 575 |
| KCD subcategories | 4,868 |
| KCD five-character details | 279 |

13,385 codes link to a review page. There are 5,743 direct mappings and 7,642 more specific codes leading to the same community. Influenza and COVID-19 each have two direct codes, and one original page has no code. All official labels remain unchanged. A page title includes a code where two distinct diagnoses would otherwise have the same Korean or normalized title, for example K83.1 and Q44.2.

[The community policy](community.json) is an editorial grouping for self-reported experiences. It has not undergone individual clinical adjudication. A FLUE page does not establish diagnostic equivalence, medical advice or claims eligibility.

1. The importer excludes reference headings, morphology, activities, external causes, Z encounters and status codes, KCD asterisk manifestations and HIRA codes marked ineligible as a primary diagnosis. Exclusions apply before existing links and propagate to child codes. R findings do not open new pages. R05 and R51 retain their original symptom pages.
2. U codes require explicit assignment. U04 and U04.9, U07.0–U07.2, U10 and U10.9, and the named Korean medicine disease codes U86.0–U86.9 and U87.0–U87.8 are eligible. History, supplementary post-COVID attribution, vaccination, resistance, pattern and recurrence codes remain reference-only.
3. Eligible A–Q diagnoses and S–T injuries, poisonings and complications are considered throughout the tree. The `exclude` lists remove care and delivery context, outcome codes, attribution and extent modifiers, sequela origin codes and residual buckets without a sufficiently specific diagnosis. A named illness can still qualify when its severity or site is unspecified.
4. The original `existing`, `categories`, `specific` and `additionalLinks` preserve established identities. An eligible standalone category or listed `families` category gets one page. Mixed categories lead to their subcategories. The `splitDetails` list separates further diagnoses, for example G47.30 and G47.31. Other refinements, including anatomical site and complication detail, follow their eligible parent. E11.51 thus reaches the original E11 page. Every split must have a reachable review destination.
5. The policy uses compact uppercase keys in the new lists. The original mapping sections retain official punctuation. The importer materializes the resulting links for one revision, with no changes to review aggregation. No medical descriptions, symptoms, pathogens, treatment advice or personalized matching rules are imported.

| Reason for no link, stored in `flue.kcd_nodes.reason` | Rows |
| --- | ---: |
| Navigation headings | 305 |
| Morphology appendix | 957 |
| Additional HIRA activities | 23,569 |
| External causes | 4,139 |
| Choose a more specific subtype | 851 |
| Encounters and status | 787 |
| Non-primary or asterisk | 885 |
| Signs, findings and mortality | 422 |
| Special-purpose codes | 167 |
| Care or outcome | 163 |
| Context or modifier | 97 |
| Sequela attribution | 87 |
| Nonspecific group | 294 |
| **Unmapped** | **32,723** |

## Verification and future revisions

```sh
python -m unittest discover -s tests -p test_kcd.py
docker exec -i supabase_db_flue-kcd-qa psql -X -v ON_ERROR_STOP=1 -U postgres < tests/kcd.sql
```

The SQL checks require a **disposable** local Supabase with the pinned release. They roll back a fixture account, reviews on original and expanded pages, their points and a visibility change. For browser tests follow the root README's isolated member setup and also set `FLUE_E2E_KCD=1`. Override `FLUE_E2E_MAILPIT` if necessary. The tests cover code variants, Korean spacing, English case, aliases, parent navigation, pagination, visibility and keyboard access. For performance, inspect `EXPLAIN (ANALYZE, BUFFERS)` on the predicate `flue.kcd_grams(terms) @> flue.kcd_grams(array['당뇨'])`. The GIN index supplies candidates and literal matching filters them.

For a subsequent release, check both agencies for corrections and license changes. Pin new URLs, digests, counts, version, revision and date, and review the hierarchy exceptions, source credits and mappings. Supply `--release`, `--policy` and a fresh `--cache` directory. Review differences in a disposable database before applying. Record a new revision even for policy-only changes. Reusing an existing code for a different condition requires manual adjudication. A new release switches the active index atomically and retains earlier records and community URLs. When a unit is removed from the crosswalk, its community page remains until an explicit moderation decision.
