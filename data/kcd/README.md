# FLUE KCD-9 data guide

## Source and use

[Statistics Korea notice 2025-299](https://mods.go.kr/boardDownload.es?bid=107&list_no=437419&seq=1) made KCD-9 effective on January 1, 2026. The [KSSC revisions board](https://kssc.mods.go.kr:8443/ksscNew_web/kssc/common/CommonBoardList.do?gubun=2&strCategoryNameCode=003&strBbsId=kcdtnr&categoryMenu=011&top_menu=3&sub_menu=351) checked on December 22, 2026 KST listed the [third correction of December 23, 2025](https://kssc.mods.go.kr:8443/ksscNew_web/kssc/common/CommonBoardView.do?gubun=2&strCategoryNameCode=003&strBbsId=kcdtnr&categoryMenu=011&top_menu=3&sub_menu=351&nttId=1354) as the most recent errata. Its later September 2026 posts are coding guidance and examples. [HIRA's December 30 notice](https://www.hira.or.kr/rc/drug/insuadtcrtr/bbsView.do?brdBltNo=53051&brdScnBltNo=4&pgmid=HIRAA030069000400) confirms the third correction.

- 국가데이터처, 제9차 한국표준질병ㆍ사인분류 DB masterfile_251223, 2025. The [KSSC copyright page](https://kssc.mods.go.kr:8443/ksscNew_web/kssc/common/copyright.do?gubun=1&top_menu=46&main_menu=759&sub_menu=0&sub2_menu=0) identifies [KOGL Type 3](https://www.kogl.or.kr/info/licenseType3.do) for this resource. Attribution is required and modifications are restricted. Keep the workbook intact. FLUE uses a local lookup index with original labels and separate FLUE mappings. Do not distribute a reformatted workbook or republish a derived database under the HIRA license. Before external distribution, confirm permission for the planned presentation and any format conversion with KSSC.
- 건강보험심사평가원, [상병마스터_20260331](https://www.data.go.kr/data/15067467/fileData.do), published November 17, 2026 according to the [official metadata](https://www.data.go.kr/catalog/15067467/fileData.json). [KOGL Type 1](https://www.kogl.or.kr/info/licenseType1.do) allows reuse and adaptation with attribution. HIRA contributes additional terms and [external-cause activity codes](https://www.hira.or.kr/rc/drug/insuadtcrtr/bbsView.do?brdBltNo=53043&brdScnBltNo=4&pgmid=HIRAA030069000400). Claim flags are not clinical recommendations.
- The checked URLs, release identity and SHA-256 digests are in [release.json](release.json). These digests pin the original downloads. They are not signatures from the agencies. Additional common names and search-only spellings include their own source references in [community.json](community.json). FLUE is responsible for the crosswalk. The agencies have not endorsed it.

## Import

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

**Review policy.** On the original catalog, 20 entries remain and 202 are added, for 222 reviewable pages. The explicit policy selects 165 three-character units and 37 narrower units. For example J30.0 and J30.1 have separate pages. No prefix rule rolls reviews up to a parent. There are 236 code links, including 21 links to 19 original pages and 13 individually selected secondary codes. The original allergic conjunctivitis page remains available without a forced code match. This editorial selection is not a clinical validation of equivalence. Detailed records always remain discoverable even without an approved community mapping.

| Reason for no direct review link | Rows |
| --- | ---: |
| Navigation headings | 305 |
| Morphology appendix | 957 |
| Additional HIRA activities | 23,569 |
| External causes | 4,139 |
| Signs, supplementary, special-use or non-primary codes | 2,286 |
| No curated community unit yet | 14,616 |
| **Unmapped** | **45,872** |

The private `flue.kcd_nodes.reason` column gives the reason per record. No medical descriptions, symptoms, pathogens, treatment advice or personalized matching rules are imported.

## Verification and future revisions

```sh
python -m unittest discover -s tests -p test_kcd.py
docker exec -i supabase_db_flue-kcd-qa psql -X -v ON_ERROR_STOP=1 -U postgres < tests/kcd.sql
```

The SQL checks require a **disposable** local Supabase with the pinned release. They roll back a fixture account, a review, its points and a visibility change. For browser tests follow the root README's isolated member setup and also set `FLUE_E2E_KCD=1`. Override `FLUE_E2E_MAILPIT` if necessary. The tests cover code variants, Korean spacing, English case, aliases, parent navigation, pagination, visibility and keyboard access. For performance, inspect `EXPLAIN (ANALYZE, BUFFERS)` on the predicate `flue.kcd_grams(terms) @> flue.kcd_grams(array['당뇨'])`. The GIN index supplies candidates and literal matching filters them.

For a subsequent release, check both agencies for corrections and license changes. Pin new URLs, digests, counts, version, revision and date, and review the hierarchy exceptions, source credits and mappings. Supply `--release`, `--policy` and a fresh `--cache` directory. Review differences in a disposable database before applying. Record a new revision even for policy-only changes. Reusing an existing code for a different condition requires manual adjudication. A new release switches the active index atomically and retains earlier records and community URLs. When a unit is removed from the crosswalk, its community page remains until an explicit moderation decision.
