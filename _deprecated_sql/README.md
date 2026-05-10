# Deprecated SQL Scripts

These files are **kept only for historical reference**. They contain bugs that have been fixed in the consolidated `../CarMatrix_Setup.sql`.

## Do NOT run these scripts.

| File | Why deprecated |
|---|---|
| `ProjectSQLQuery1.sql` | Original schema. `sp_CreateBooking` auto-clones cars on every booking; missing community-sharing tables; references `Cars.driver_id` that was never defined elsewhere. |
| `ProjectSQLQuery2.sql` | Supplementary. Superseded by setup script. |
| `UpdateSp.sql` | Patch for `sp_SearchAvailableCars`. Consolidated into setup script. |
| `FullSeed.sql` | Uses MySQL `LIMIT 1` syntax (invalid in MSSQL); fake bcrypt hash placeholder. |
| `SeedCars.sql` | Older seed with broken FK references. |
| `SeedCarsWithImages.sql` | Same as above. |

## What to use instead

Run **`../CarMatrix_Setup.sql`** — it builds the database, schema, stored procedures, views, triggers, and seeds in a single script with all bugs fixed and Community Car Sharing tables included.
