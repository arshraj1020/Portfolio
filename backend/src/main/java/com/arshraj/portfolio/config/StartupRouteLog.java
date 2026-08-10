package com.arshraj.portfolio.config;

import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.ApplicationContext;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.mvc.method.RequestMappingInfo;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

/**
 * Logs the API routes this process actually mapped, once, at startup.
 *
 * WHY
 *
 * `/api/github` returned a 404 from a running server while the code, the build
 * and the whole test suite were correct — the process answering the request had
 * been started from an earlier build. That is an easy mistake to make and a
 * genuinely hard one to see: every endpoint that existed before still worked,
 * so the server looked healthy.
 *
 * One line in the log removes the ambiguity. "Is the server I am curling the
 * one I just built?" becomes a glance rather than an investigation.
 *
 * Deliberately INFO and deliberately one line. Spring can log all mappings at
 * TRACE, but that is hundreds of lines including framework internals, so nobody
 * turns it on. This prints only our own routes.
 */
@Component
public class StartupRouteLog {

  private static final Logger log = LoggerFactory.getLogger(StartupRouteLog.class);

  private static final String MAPPING_BEAN = "requestMappingHandlerMapping";

  /**
   * The handler mapping is read from the event rather than injected. Injecting
   * MVC infrastructure into an ordinary component during context startup is a
   * needless way to introduce a cycle, and this only needs to run once the
   * context is already up.
   */
  @EventListener(ApplicationReadyEvent.class)
  public void logMappedRoutes(ApplicationReadyEvent event) {
    ApplicationContext context = event.getApplicationContext();
    if (!context.containsBean(MAPPING_BEAN)) {
      return; // Not a servlet web context. Nothing to report.
    }

    RequestMappingHandlerMapping mapping =
        context.getBean(MAPPING_BEAN, RequestMappingHandlerMapping.class);

    List<String> routes =
        mapping.getHandlerMethods().keySet().stream()
            .flatMap(
                (RequestMappingInfo info) ->
                    info.getPatternValues().stream()
                        .flatMap(
                            pattern ->
                                info.getMethodsCondition().getMethods().stream()
                                    .map(method -> method + " " + pattern)))
            .filter(route -> route.contains("/api/"))
            .sorted()
            .toList();

    log.info("Mapped {} API routes: {}", routes.size(), String.join(", ", routes));
  }
}
