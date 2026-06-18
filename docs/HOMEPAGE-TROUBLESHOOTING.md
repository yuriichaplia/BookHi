# Homepage troubleshooting

BookHi 2.4.0 adds cache-versioned public assets. The rendered page should reference:

- `/css/app.css?v=2.4.0`
- `/js/app.js?v=2.4.0`

Dynamic HTML responses also include:

```text
Cache-Control: no-store
X-BookHi-Version: 2.4.0
```

After replacing an older project folder, stop old Compose projects and rebuild:

```bash
docker compose down --remove-orphans
docker compose build --no-cache
docker compose up
```

Verify that port 3000 is served by the current application:

```bash
curl -I http://localhost:3000/
```

The response should include `X-BookHi-Version: 2.4.0`. If it does not, another older container may still own port 3000. List it with `docker ps` and stop that container before starting the current project.
