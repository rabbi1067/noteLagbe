# ===================================================================
# NoteLagbe Backend - Root Dockerfile for Render Deployments
# ===================================================================

FROM maven:3.9-eclipse-temurin-21-alpine AS build
WORKDIR /workspace

# Configure Maven settings to use Google Maven Central mirror and prevent 429 Too Many Requests on Render
COPY settings.xml /root/.m2/settings.xml
COPY settings.xml ./settings.xml
COPY backend/pom.xml ./pom.xml

RUN mvn dependency:go-offline -B -s settings.xml \
    -Dmaven.wagon.http.retryHandler.count=5 \
    -Dmaven.wagon.http.serviceUnavailableRetryHandler.count=5 \
    -Dhttp.keepAlive=false || true

COPY backend/src ./src
RUN mvn clean package -DskipTests -Dmaven.test.skip=true -s settings.xml \
    -Dmaven.wagon.http.retryHandler.count=5 \
    -Dmaven.wagon.http.serviceUnavailableRetryHandler.count=5 \
    -Dhttp.keepAlive=false

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
RUN apk add --no-cache curl

COPY --from=build /workspace/target/notelagbe-backend-1.0.0.jar app.jar

ENV PORT=10000
EXPOSE 10000

# Run with strict memory bounds and Serial GC tailored for Render's 512MB free tier limit:
# Max Heap: 240m, Max Metaspace: 110m, CodeCache: 40m, Thread stack: 256k -> Total max RSS ~430m
ENTRYPOINT ["java", "-XX:+UseContainerSupport", "-XX:+UseSerialGC", "-Xmx240m", "-Xms96m", "-XX:MaxMetaspaceSize=110m", "-XX:ReservedCodeCacheSize=40m", "-Xss256k", "-XX:+ExitOnOutOfMemoryError", "-Djava.security.egd=file:/dev/./urandom", "-jar", "app.jar"]
