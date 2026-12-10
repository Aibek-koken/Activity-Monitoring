package com.easylang.activitymonitoring.config;

import com.easylang.activitymonitoring.model.Role;
import com.easylang.activitymonitoring.model.User;
import com.easylang.activitymonitoring.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Creates the initial production accounts when demo seeding is disabled.
 *
 * <p>Every account is optional and requires an explicit password. Existing
 * accounts are never modified, so redeploying does not reset a password.</p>
 */
@Component
@Profile("prod")
@ConditionalOnProperty(name = "app.bootstrap.enabled", havingValue = "true")
public class ProductionAccountBootstrap implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(ProductionAccountBootstrap.class);
    private static final int MIN_PASSWORD_LENGTH = 12;

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final List<Account> accounts;

    public ProductionAccountBootstrap(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            @Value("${app.bootstrap.manager-email:}") String managerEmail,
            @Value("${app.bootstrap.manager-password:}") String managerPassword,
            @Value("${app.bootstrap.manager-name:}") String managerName,
            @Value("${app.bootstrap.editor-email:}") String editorEmail,
            @Value("${app.bootstrap.editor-password:}") String editorPassword,
            @Value("${app.bootstrap.editor-name:}") String editorName,
            @Value("${app.bootstrap.translator-email:}") String translatorEmail,
            @Value("${app.bootstrap.translator-password:}") String translatorPassword,
            @Value("${app.bootstrap.translator-name:}") String translatorName
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.accounts = List.of(
                new Account(managerEmail, managerPassword, managerName, Role.PROJECT_MANAGER),
                new Account(editorEmail, editorPassword, editorName, Role.CHIEF_EDITOR),
                new Account(translatorEmail, translatorPassword, translatorName, Role.TRANSLATOR)
        );
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        List<String> created = new ArrayList<>();
        for (Account account : accounts) {
            String email = account.email() == null ? "" : account.email().trim();
            if (email.isEmpty()) {
                continue;
            }
            if (userRepository.findByEmailIgnoreCase(email).isPresent()) {
                log.info("Production account {} already exists; leaving it unchanged.", email);
                continue;
            }

            String password = account.password();
            if (password == null || password.length() < MIN_PASSWORD_LENGTH) {
                log.warn("Skipping production account {} because its password is missing or shorter than {} characters.",
                        email, MIN_PASSWORD_LENGTH);
                continue;
            }
            if (!email.contains("@")) {
                log.warn("Skipping production account with invalid email address.");
                continue;
            }

            String name = account.name() == null || account.name().isBlank()
                    ? defaultName(account.role())
                    : account.name().trim();
            userRepository.save(new User(
                    email.toLowerCase(Locale.ROOT),
                    initials(name),
                    name,
                    passwordEncoder.encode(password),
                    account.role()
            ));
            created.add(email);
        }

        if (!created.isEmpty()) {
            log.info("Created initial production accounts: {}", String.join(", ", created));
        }
    }

    private static String defaultName(Role role) {
        return switch (role) {
            case PROJECT_MANAGER -> "Project Manager";
            case CHIEF_EDITOR -> "Chief Editor";
            case TRANSLATOR -> "Translator";
        };
    }

    private static String initials(String name) {
        String[] parts = name.trim().split("\\s+");
        StringBuilder initials = new StringBuilder();
        for (String part : parts) {
            if (!part.isEmpty() && initials.length() < 8) {
                initials.append(Character.toUpperCase(part.charAt(0)));
            }
        }
        return initials.isEmpty() ? "EL" : initials.toString();
    }

    private record Account(String email, String password, String name, Role role) {
    }
}
