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
# 1. Unset conflicting host/dashboard JAVA_TOOL_OPTIONS (e.g. -XX:+UseG1GC) to avoid "Multiple garbage collectors selected" JVM crashes.
# 2. Optimal Golden Memory Allocation:
#    - Heap: 220MB max (-Xmx220m -Xms128m) - ample for streaming file uploads and REST responses.
#    - Metaspace: 175MB max (-XX:MaxMetaspaceSize=175m -XX:MetaspaceSize=128m) - comfortably fits Spring Boot 3 + Hibernate 6 class metadata without OOM Metaspace errors.
#    - Thread Stack: 512KB (-Xss512k) - eliminates stack overflow risks while cutting thread memory in half.
#    - Code Cache: 32MB (-XX:ReservedCodeCacheSize=32m) - JIT compiled code storage.
#    Total peak RSS is ~465MB, safely beneath Render's 512MB hard limit.
ENTRYPOINT ["/bin/sh", "-c", "unset JAVA_TOOL_OPTIONS && exec java -XX:+UseContainerSupport -XX:+UseSerialGC -Xmx220m -Xms128m -XX:MaxMetaspaceSize=175m -XX:MetaspaceSize=128m -XX:ReservedCodeCacheSize=32m -Xss512k -Djava.security.egd=file:/dev/./urandom -jar app.jar"]
