# 11 — Docker Infrastructure

Only services defined in the root `docker-compose.yml` are shown. The Supabase stack is external to this Compose project.

```mermaid
flowchart TB
    subgraph Internet["Host and external connections"]
        Browser["Browser"]
        Supabase["External Supabase<br/>Auth, PostgreSQL, Storage"]
        Acme["External ACME endpoint"]
    end

    subgraph Compose["Docker Compose"]
        subgraph Network["synapse-network (bridge)"]
            Nginx["nginx:1.27-alpine<br/>service: nginx<br/>host ports 80:80, 443:443"]
            App["Root Dockerfile<br/>service: app<br/>container port 3000"]
            ML["ml-service/Dockerfile<br/>service: ml-api<br/>container port 8000"]
            Redis["redis:7-alpine<br/>service: redis<br/>container port 6379"]
        end

        Certbot["certbot/certbot:latest<br/>service: certbot<br/>default Compose network"]

        RedisVolume[("redis-data")]
        Models[("Host bind mount<br/>SYNAPSE_MODELS_PATH -> /models:ro")]
        CertEtc[("certbot-etc")]
        CertVar[("certbot-var")]
        Webroot[("webroot")]
    end

    Browser -->|"published HTTP / HTTPS"| Nginx
    Nginx -->|"proxy_pass app:3000"| App
    App -->|"ML_SERVICE_URL"| ML
    App -->|"REDIS_URL"| Redis
    App -->|"Supabase URL and credentials"| Supabase
    App -. "depends_on: ml-api healthy" .-> ML
    App -. "depends_on: redis healthy" .-> Redis
    Nginx -. "depends_on: app healthy" .-> App
    Certbot -. "depends_on: nginx started" .-> Nginx

    Redis ---|"persistent /data"| RedisVolume
    Models --- ML
    Nginx ---|"certificate read-only mount"| CertEtc
    Certbot --- CertEtc
    Nginx --- CertVar
    Certbot --- CertVar
    Nginx ---|"HTTP-01 challenge webroot"| Webroot
    Certbot ---|"challenge and renewal files"| Webroot
    Certbot -->|"certificate renewal"| Acme
```

`app` depends on healthy `ml-api` and `redis`; `nginx` depends on healthy `app`. The three application services and Nginx share `synapse-network`; only Nginx publishes host ports. Certbot has no explicit `synapse-network` attachment and communicates with Nginx through shared volumes for webroot challenges and certificate files. The ML model path is a read-only host bind mount. Compose does not define Supabase containers or a database volume.

The `ml-api` healthcheck calls `/health/live`, so it proves process liveness only; it does not require either model checkpoint to be ready.

Dotted arrows denote Compose `depends_on` ordering/health conditions, not network connections. Certbot shares volumes with Nginx but is not attached to `synapse-network`.
