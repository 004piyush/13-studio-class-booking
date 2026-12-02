# Stage 1: Build executable Spring Boot JAR
FROM maven:3.9-eclipse-temurin-17 AS build

WORKDIR /app

# Copy POM first to cache Maven dependencies
COPY pom.xml ./
RUN mvn dependency:go-offline -B

# Copy application source and build the fat JAR
COPY src ./src
RUN mvn clean package -DskipTests -B

# Stage 2: Minimal JRE runtime image
FROM eclipse-temurin:17-jre-alpine AS runtime

WORKDIR /app

# Run as an unprivileged non-root user
RUN addgroup -S spring && adduser -S spring -G spring

COPY --from=build --chown=spring:spring /app/target/*.jar /app/app.jar

USER spring:spring

EXPOSE 8080

ENTRYPOINT ["sh", "-c", "java -XX:+UseContainerSupport -XX:MaxRAMPercentage=75.0 -Dserver.port=${PORT:-8080} -jar /app/app.jar"]