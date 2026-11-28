# ============================================================
# SYNAPSE — Multi-Stage Production Dockerfile
# ============================================================
# Stage 1: deps     — Install dependencies
# Stage 2: builder  — Build the Next.js application
# Stage 3: runner   — Minimal production image (~120MB)
# ============================================================

# ------------------------------------
# Stage 1: Dependencies
# ------------------------------------
FROM node:20-alpine AS deps

RUN apk add --no-cache libc6-compat

WORKDIR /app

# Copy package files for optimal layer caching
COPY package.json package-lock.json* ./

# Install dependencies (ci for reproducible builds)
RUN npm ci --ignore-scripts

# ------------------------------------
# Stage 2: Builder
# ------------------------------------
FROM node:20-alpine AS builder

WORKDIR /app

# Copy deps from previous stage
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Build-time environment variables
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ARG NEXT_PUBLIC_APP_URL

ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL
ENV NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL
ENV NEXT_TELEMETRY_DISABLED=1

# Build Next.js in standalone mode
RUN npm run build

# ------------------------------------
# Stage 3: Production Runner
# ------------------------------------
FROM node:20-alpine AS runner

WORKDIR /app

# Security: run as non-root user
RUN addgroup --system --gid 1001 synapse && \
    adduser --system --uid 1001 synapse

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# Copy only what's needed for production
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static

# Set ownership
RUN chown -R synapse:synapse /app

USER synapse

EXPOSE 3000

# Health check for Docker and orchestrators
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/api/health || exit 1

CMD ["node", "server.js"]
