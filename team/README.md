# Optional team workspace

This WSGI application is separate from the public Pages site. Use one database per trusted team. Every team member may read all projects. The host must authenticate every request, set the WSGI REMOTE_USER variable from its own authenticated principal and serve the editor suite on the same origin. Do not copy identity from request headers. Expose only the built web folders and the WSGI endpoint. Store the database and backups outside the web root. Use HTTPS and a web server request limit of 250000 bytes.

Mount the following entry point at /app-document-studio/team-api with the team directory on the Python path. Replace the example roles, origin and database location in private server configuration.

```python
from store import workspace
application = workspace('/srv/private/studio.db',
    {'writer': 'editor', 'auditor': 'reviewer', 'viewer': 'reader'},
    'https://studio.example.invalid')
```

An editor saves a draft and submits that exact revision. A different reviewer approves or rejects the stored payload. Saving after approval creates a new draft. Updates require the last revision number. Stale writes return 409. History records the authenticated actor, original author and UTC time. The UI lists the most recent 200 revisions. There is no automatic delivery, shared public tenant or deletion endpoint. Manage retention, operating-system permissions, backups and recovery at the host. Team approval never authorizes a payment or delivery.

Run `python3 -m unittest discover -s team`. The tests use temporary storage and synthetic identities.
