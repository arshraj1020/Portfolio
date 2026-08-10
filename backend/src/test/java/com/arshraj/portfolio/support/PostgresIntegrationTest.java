package com.arshraj.portfolio.support;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;

/**
 * Marks a full-stack integration test backed by a throwaway PostgreSQL
 * container.
 *
 * A composed annotation rather than an abstract base class: annotations on a
 * superclass are resolved through several different code paths depending on
 * which framework reads them, and the previous base class was where both the
 * Docker guard and the property binding silently failed. Composition is
 * unambiguous — Spring resolves meta-annotations on the test class itself.
 */
@Target(ElementType.TYPE)
@Retention(RetentionPolicy.RUNTIME)
@Documented
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
public @interface PostgresIntegrationTest {}
