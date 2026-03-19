# Production Migration Guide

This project uses Prisma Migrate with PostgreSQL in production.

## Prerequisites

- `DATABASE_URL` points to the production PostgreSQL connection (pooled).
- `DIRECT_URL` points to a direct PostgreSQL connection for migrations (recommended when using PgBouncer).
- `sslmode=require` is present in both URLs.
- A current backup exists before applying schema changes.

Example:

```env
DATABASE_URL="postgresql://DB_USER:DB_PASSWORD@DB_HOST:5432/dontforget?schema=public&sslmode=require&connection_limit=20&pool_timeout=20"
DIRECT_URL="postgresql://DB_USER:DB_PASSWORD@DB_HOST:5432/dontforget?schema=public&sslmode=require"
```

## Run Migrations in Production

1. Build and deploy application code.
2. Ensure environment variables are loaded.
3. Run migrations with deploy mode (never `migrate dev` in production):

```bash
npm run db:migrate:prod
```

Internally this runs:

```bash
prisma migrate deploy
```

## Seed Data in Production

Only run seed scripts that are idempotent and safe for production.

```bash
npm run db:seed:prod
```

## Rollback Procedures

Prisma migrations are forward-only by default. Use one of these rollback strategies:

1. **Preferred: restore from backup**
   - Put app in maintenance mode.
   - Restore the latest verified PostgreSQL backup.
   - Re-deploy the last known-good application version.

2. **Manual corrective migration**
   - Create a new migration that reverses the bad change.
   - Validate in staging first.
   - Deploy with `prisma migrate deploy`.

3. **Mark migration state (advanced, use carefully)**
   - If a migration partially failed, reconcile history:

```bash
prisma migrate resolve --rolled-back <migration_name>
prisma migrate resolve --applied <migration_name>
```

Only use `migrate resolve` with a documented incident record.

## Backup Strategy

Use the provided backup script:

```bash
npm run db:backup
```

Recommended production backup policy:

- Nightly full logical backup (`pg_dump -Fc`).
- Pre-deployment backup before every migration.
- Encrypt backups at rest and in transit.
- Store backups in off-site/object storage with lifecycle retention.
- Perform regular restore drills in a staging environment.

## Safety Checklist Before Every Migration

- [ ] Migration tested in staging with production-like data.
- [ ] Pre-migration backup completed and verified.
- [ ] Migration reviewed for destructive operations.
- [ ] Application version and migration set are compatible.
- [ ] Rollback plan documented and on-call notified.
