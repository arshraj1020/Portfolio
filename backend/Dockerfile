# Production image for the portfolio backend.
#
# WHY DOCKER AT ALL
#
# Render's language selector has no Java option — its native runtimes are
# Node, Python, Ruby, Go, Rust, Elixir and PHP. Docker is the supported path
# for a JVM service, and it is also the only one that pins the Java version
# rather than inheriting whatever the platform provides.
#
# There is no Maven wrapper in this repository, so the build stage brings its
# own Maven. That is the reason for a multi-stage build: Maven and the full JDK
# are needed to produce the jar and are dead weight at runtime.

# ---------------------------------------------------------------- build stage
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /build

# Dependencies resolve from the POM alone, so this layer is reused whenever
# only source changes. `|| true` is deliberate and is NOT hiding a failure:
# this step only warms the local repository, and the `package` below resolves
# anything it missed. A cache-warming step must never fail a build.
COPY pom.xml ./
RUN mvn -B -Dmaven.test.skip=true dependency:go-offline || true

COPY src ./src

# `maven.test.skip` rather than `skipTests`: skipTests still COMPILES the test
# sources, which would pull Testcontainers and the whole test tree into a build
# that cannot run them anyway. The integration suite needs a Docker daemon —
# impossible inside a build container — so tests belong in `mvn clean verify`
# locally or in CI, never on the deploy host.
RUN mvn -B -Dmaven.test.skip=true clean package

# -------------------------------------------------------------- runtime stage
FROM eclipse-temurin:21-jre AS runtime

# Unprivileged user. Nothing here needs root, and a container that runs as root
# is one container-escape away from being a real problem.
RUN groupadd --system app && useradd --system --gid app --home /app app
WORKDIR /app

# Wildcard so the artifact version in pom.xml can change without editing this
# file. Renamed to a fixed path so the ENTRYPOINT never has to glob.
COPY --from=build /build/target/portfolio-backend-*.jar app.jar
USER app

# Documentation only — Render routes to whatever port the process binds, and
# the application binds ${PORT} (default 10000 on Render). Nothing here
# hardcodes 8080, so local development keeps its 8080 default untouched.
EXPOSE 10000

# Containers get a memory limit, not a machine. MaxRAMPercentage sizes the heap
# against the cgroup limit instead of against the host, which is what stops a
# 512 MB free instance from being OOM-killed by a JVM that thinks it has more.
ENV JAVA_OPTS="-XX:MaxRAMPercentage=75.0 -XX:+UseSerialGC"

# `exec` so the JVM becomes PID 1 and receives SIGTERM directly. Without it the
# shell holds PID 1, the JVM never sees the signal, and the graceful shutdown
# configured in application-prod.yml never runs.
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar /app/app.jar"]
