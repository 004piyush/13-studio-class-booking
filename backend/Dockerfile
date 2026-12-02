# Stage 1: Build executable Spring Boot JAR
FROM eclipse-temurin:17-jdk-alpine AS build

WORKDIR /app

# Copy Maven wrapper and POM first to leverage Docker layer caching for dependencies
COPY mvnw ./
COPY .mvn ./.mvn
COPY pom.xml ./

# Normalize potential Windows CRLF endings on mvnw and bootstrap maven-wrapper.jar if absent
RUN sed -i 's/\r$//' mvnw && \
    chmod +x mvnw && \
    if [ ! -f .mvn/wrapper/maven-wrapper.jar ]; then \
        WRAPPER_URL=$(grep '^wrapperUrl=' .mvn/wrapper/maven-wrapper.properties | cut -d'=' -f2- | tr -d '\r') && \
        wget -q -O .mvn/wrapper/maven-wrapper.jar "$WRAPPER_URL"; \
    fi && \
    ./mvnw dependency:go-offline -B

# Copy application source and build the fat JAR
COPY src ./src
RUN ./mvnw clean package -DskipTests -B

# Stage 2: Minimal JRE runtime image
FROM eclipse-temurin:17-jre-alpine AS runtime

WORKDIR /app

# Run as an unprivileged non-root user
RUN addgroup -S spring && adduser -S spring -G spring

COPY --from=build --chown=spring:spring /app/target/*.jar /app/app.jar

USER spring:spring

EXPOSE 8080

ENTRYPOINT ["sh", "-c", "java -XX:+UseContainerSupport -XX:MaxRAMPercentage=75.0 -Dserver.port=${PORT:-8080} -jar /app/app.jar"]
