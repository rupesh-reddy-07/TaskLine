FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /build
COPY pom.xml .
COPY src src
RUN mvn -B package

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /build/target/taskline-1.0.0.jar app.jar

ENV SPRING_PROFILES_ACTIVE=mysql,production
EXPOSE 8080

USER 10001:10001
ENTRYPOINT ["java", "-jar", "app.jar"]