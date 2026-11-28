# 02 — Deployment Architecture

This diagram mirrors the services, exposed ports, dependencies, mounts, and named volumes in the root `docker-compose.yml`. Supabase is an external dependency, not a Compose container.

```mermaid
flowchart TB
    Client["Browser / API client"]
    Internet["Internet<br/>ACME certificate endpoint"]

    subgraph Compose["Docker Compose project"]
        subgraph AppNetwork["synapse-network (bridge)"]
            Nginx["nginx:1.27-alpine<br/>synapse-nginx<br/>published 80:80, 443:443"]
            App["Root Dockerfile<br/>Next.js app:3000<br/>expose only"]
            ML["ml-service/Dockerfile<br/>FastAPI ml-api:8000<br/>expose only"]
            Redis["redis:7-alpine<br/>redis:6379<br/>expose only"]
        end

        Certbot["certbot/certbot:latest<br/>renewal loop<br/>Compose default network"]

        RedisData[("redis-data volume<br/>/data")]
        ModelMount[("Host SYNAPSE_MODELS_PATH<br/>mounted read-only at /models")]
        CertEtc[("certbot-etc volume")]
        CertVar[("certbot-var volume")]
        Webroot[("webroot volume<br/>ACME challenge files")]
    end

    Supabase["External Supabase project or<br/>separately started Supabase CLI stack<br/>Auth, PostgreSQL, Storage"]

    Client -->|"80 / 443"| Nginx
    Nginx -->|"reverse proxy app:3000"| App
    App -->|"ML_SERVICE_URL<br/>http://ml-api:8000"| ML
    App -->|"REDIS_URL<br/>redis:6379"| Redis
    App -->|"HTTPS using Supabase URL/key"| Supabase
    App -. "depends_on: ml-api healthy" .-> ML
    App -. "depends_on: redis healthy" .-> Redis
    Nginx -. "depends_on: app healthy" .-> App
    Certbot -. "depends_on: nginx started" .-> Nginx

    Redis --- RedisData
    ML --- ModelMount
    Nginx ---|"read-only certificates"| CertEtc
    Certbot --- CertEtc
    Nginx --- CertVar
    Certbot --- CertVar
    Nginx ---|"serves ACME webroot on port 80"| Webroot
    Certbot ---|"writes challenge / renewal data"| Webroot
    Certbot -->|"ACME HTTPS renewal"| Internet
```

`app` waits for healthy `redis` and `ml-api`; `nginx` waits for a healthy `app`. Only Nginx publishes host ports. The ML model bind mount defaults to `./ml-service/models` and is read-only. Certbot shares certificate and webroot volumes with Nginx but has no explicit membership in `synapse-network`. Local Supabase services are started separately with the Supabase CLI.

The `ml-api` healthcheck calls `/health/live`; it confirms process liveness, not model readiness. Missing or invalid model artifacts do not prevent the Compose services from starting.

Dotted arrows denote Compose `depends_on` ordering/health conditions, not application traffic. Certbot shares volumes with Nginx but is not attached to `synapse-network`.
