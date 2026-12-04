package com.taskline.account;

import com.taskline.task.TaskRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.security.*;
import java.util.Base64;
import java.util.Locale;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/account")
public class AccountController {
    private static final String USER_ID = "taskline.accountId";
    private final AccountRepository accounts;
    private final TaskRepository tasks;
    private final TransactionTemplate transaction;

    public AccountController(AccountRepository accounts, TaskRepository tasks, TransactionTemplate transaction) {
        this.accounts = accounts;
        this.tasks = tasks;
        this.transaction = transaction;
    }

    public record Credentials(@NotBlank @Email @Size(max = 254) String email,
                              @NotBlank @Size(max = 128) String password) {}
    public record Registration(@NotBlank @Size(max = 80) String name,
                               @NotBlank @Email @Size(max = 254) String email,
                               @NotBlank @Size(min = 8, max = 128) String password) {}
    public record Settings(@NotBlank @Size(max = 80) String name, @Min(5) @Max(90) int focusMinutes) {}
    public record Profile(String name, String email, int focusMinutes) {}

    @PostMapping("/register")
    public synchronized Profile register(@Valid @RequestBody Registration input, HttpServletRequest request) {
        String email = normalize(input.email());
        Account account = transaction.execute(status -> {
            if (accounts.findByEmail(email).isPresent()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already registered");
            }
            boolean firstAccount = accounts.count() == 0;
            Account created = new Account();
            created.name = input.name().strip();
            created.email = email;
            created.focusMinutes = 25;
            byte[] salt = new byte[16];
            new SecureRandom().nextBytes(salt);
            created.passwordHash = Base64.getEncoder().encodeToString(salt) + ":" +
                Base64.getEncoder().encodeToString(derive(input.password(), salt));
            accounts.saveAndFlush(created);
            if (firstAccount) tasks.assignLegacyTasks(created.id);
            return created;
        });
        signIn(request, account.id);
        return profile(account);
    }

    @PostMapping("/login")
    public Profile login(@Valid @RequestBody Credentials input, HttpServletRequest request) {
        Account account = accounts.findByEmail(normalize(input.email())).orElse(null);
        String[] stored = account == null ? null : account.passwordHash.split(":");
        byte[] salt = stored == null ? new byte[16] : Base64.getDecoder().decode(stored[0]);
        byte[] supplied = derive(input.password(), salt);
        if (stored == null || !MessageDigest.isEqual(Base64.getDecoder().decode(stored[1]), supplied)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Incorrect email or password");
        }
        signIn(request, account.id);
        return profile(account);
    }

    @GetMapping
    public Profile current(HttpServletRequest request) {
        return profile(findAccount(request));
    }

    @PutMapping
    public Profile update(@Valid @RequestBody Settings input, HttpServletRequest request) {
        Account account = findAccount(request);
        account.name = input.name().strip();
        account.focusMinutes = input.focusMinutes();
        return profile(accounts.save(account));
    }

    @PostMapping(path = "/logout", consumes = "application/json")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        if (session != null) session.invalidate();
    }

    public static long currentId(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        if (session != null && session.getAttribute(USER_ID) instanceof Long id) return id;
        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sign in first");
    }

    private Account findAccount(HttpServletRequest request) {
        return accounts.findById(currentId(request))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sign in first"));
    }

    private static void signIn(HttpServletRequest request, long id) {
        request.getSession(true);
        request.changeSessionId();
        request.getSession().setAttribute(USER_ID, id);
    }

    private static Profile profile(Account account) {
        return new Profile(account.name, account.email, account.focusMinutes);
    }

    private static String normalize(String email) {
        return email.strip().toLowerCase(Locale.ROOT);
    }

    private static byte[] derive(String password, byte[] salt) {
        PBEKeySpec spec = new PBEKeySpec(password.toCharArray(), salt, 600000, 256);
        try {
            return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
        } catch (GeneralSecurityException exception) {
            throw new IllegalStateException("Password hashing unavailable", exception);
        } finally {
            spec.clearPassword();
        }
    }
}
