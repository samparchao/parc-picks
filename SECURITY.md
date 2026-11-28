# Security

Report vulnerabilities through [GitHub’s private security report form](https://github.com/samparchao/parc-picks/security/advisories/new). Include the affected version and enough detail for the maintainer to investigate. Redact pairing codes, device cookies, postcodes and credentials.

Use `.env` for local configuration and the hosting provider’s secret store for production credentials. Keep SQLite files and backups outside version control. A database can contain pairing tokens, preferences, votes and takeaway postcodes.
