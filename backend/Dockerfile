# ===================================================================
# NoteLagbe Backend - Production Multi-Stage Dockerfile (Java 21)
# ===================================================================

# Stage 1: Build Spring Boot Jar
FROM maven:3.9-eclipse-temurin-21-alpine AS build
WORKDIR /workspace

# Configure Maven settings to use Google Maven Central mirror and prevent 429 Too Many Requests on Render
COPY settings.xml /root/.m2/settings.xml
COPY settings.xml .
COPY pom.xml .

# Cache dependencies with retry parameters and Google Maven mirror
RUN mvn dependency:go-offline -B -s settings.xml \
    -Dmaven.wagon.http.retryHandler.count=5 \
    -Dmaven.wagon.http.serviceUnavailableRetryHandler.count=5 \
    -Dhttp.keepAlive=false || true

# Copy source code and build jar
COPY src ./src
RUN mvn clean package -DskipTests -Dmaven.test.skip=true -s settings.xml \
    -Dmaven.wagon.http.retryHandler.count=5 \
    -Dmaven.wagon.http.serviceUnavailableRetryHandler.count=5 \
    -Dhttp.keepAlive=false

# Stage 2: Ultra-lightweight Eclipse Temurin JRE 21 runtime
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app

# Add curl for healthchecks
RUN apk add --no-cache curl

# Copy fat jar from builder
COPY --from=build /workspace/target/notelagbe-backend-1.0.0.jar app.jar

# Render automatically binds to PORT environment variable
ENV PORT=10000
EXPOSE 10000

# Safe startup for Render free tier (512MB limit):
# 1. Unset any conflicting host/dashboard JAVA_TOOL_OPTIONS (e.g. -XX:+UseG1GC) to avoid "Multiple garbage collectors selected" JVM crashes.
# 2. Enforce Serial GC and explicit memory boundaries (Max Heap: 280m, Metaspace: 100m, CodeCache: 35m) -> Total max RSS ~440m (safe from 512MB OOM killer).
# 3. Exclude -XX:+ExitOnOutOfMemoryError so temporary heap spikes trigger GC instead of killing the entire container and causing 5-6 min cold reboot downtime.
ENTRYPOINT ["/bin/sh", "-c", "unset JAVA_TOOL_OPTIONS && exec java -XX:+UseContainerSupport -XX:+UseSerialGC -Xmx280m -Xms128m -XX:MaxMetaspaceSize=100m -XX:ReservedCodeCacheSize=35m -Xss256k -Djava.security.egd=file:/dev/./urandom -jar app.jar"]
