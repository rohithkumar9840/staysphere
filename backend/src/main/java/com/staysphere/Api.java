package com.staysphere;

import java.security.Principal;
import java.time.*;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController @RequestMapping("/api")
class Api {
  record Login(String email, String password) {}
  record Stay(Long roomId, LocalDate checkIn, LocalDate checkOut) {}
  private final Users users; private final Rooms rooms; private final Bookings bookings;
  private final PasswordEncoder enc; private final Jwt jwt;
  Api(Users u, Rooms r, Bookings b, PasswordEncoder e, Jwt j) { users = u; rooms = r; bookings = b; enc = e; jwt = j; }

  static ResponseStatusException fail(HttpStatus s, String m) { return new ResponseStatusException(s, m); }
  static void checkDates(LocalDate in, LocalDate out) {
    if (in == null || out == null || in.isBefore(LocalDate.now()) || !out.isAfter(in))
      throw fail(HttpStatus.BAD_REQUEST, "Choose a future check-in and a later check-out");
  }
  Map<String, String> session(User u) { return Map.of("token", jwt.create(u), "role", u.role); }

  @PostMapping("/auth/register") Map<String, String> register(@RequestBody Login l) {
    if (l.email() == null || !l.email().contains("@") || l.password() == null || l.password().length() < 8)
      throw fail(HttpStatus.BAD_REQUEST, "Enter a valid email and a password of 8+ characters");
    if (users.findByEmail(l.email()).isPresent()) throw fail(HttpStatus.CONFLICT, "Email already registered");
    return session(users.save(new User(l.email(), enc.encode(l.password()), "USER")));
  }

  @PostMapping("/auth/login") Map<String, String> login(@RequestBody Login l) {
    var u = users.findByEmail(l.email()).filter(x -> enc.matches(l.password(), x.password))
      .orElseThrow(() -> fail(HttpStatus.UNAUTHORIZED, "Wrong email or password"));
    return session(u);
  }

  @GetMapping("/rooms") List<Room> search(@RequestParam LocalDate checkIn, @RequestParam LocalDate checkOut,
                                          @RequestParam(defaultValue = "1") int guests) {
    checkDates(checkIn, checkOut);
    return rooms.available(checkIn, checkOut, guests, Instant.now());
  }

  @PostMapping("/rooms") Room addRoom(@RequestBody Room r) {
    if (r.name == null || r.name.isBlank() || r.capacity < 1 || r.price < 1)
      throw fail(HttpStatus.BAD_REQUEST, "Fill in name, guests and price");
    r.id = null;
    return rooms.save(r);
  }

  // Locking the room row makes concurrent requests for it wait, preventing double bookings.
  @Transactional(isolation = Isolation.READ_COMMITTED)
  @PostMapping("/bookings") Booking book(@RequestBody Stay s, Principal p,
      @RequestHeader(value = "Idempotency-Key", required = false) String key) {
    checkDates(s.checkIn(), s.checkOut());
    var room = rooms.lock(s.roomId()).orElseThrow(() -> fail(HttpStatus.NOT_FOUND, "Room not found"));
    if (key != null) {
      var old = bookings.findByUserEmailAndIdemKey(p.getName(), key);
      if (old.isPresent()) {
        var o = old.get();
        if (!o.room.id.equals(room.id) || !o.checkIn.equals(s.checkIn()) || !o.checkOut.equals(s.checkOut()))
          throw fail(HttpStatus.UNPROCESSABLE_ENTITY, "Key already used for a different booking");
        return o;
      }
    }
    if (bookings.taken(room.id, s.checkIn(), s.checkOut(), Instant.now()))
      throw fail(HttpStatus.CONFLICT, "Room is already booked for those dates");
    var b = new Booking();
    b.user = users.findByEmail(p.getName()).orElseThrow();
    b.room = room; b.checkIn = s.checkIn(); b.checkOut = s.checkOut();
    b.idemKey = key;
    b.expiresAt = Instant.now().plus(Duration.ofMinutes(10));
    return bookings.save(b);
  }

  // Demo stand-in for payment. The room lock stops a clash with a new booking at expiry time.
  @Transactional(isolation = Isolation.READ_COMMITTED)
  @PostMapping("/bookings/{id}/confirm") Booking confirm(@PathVariable Long id, Principal p) {
    var b = bookings.findById(id).filter(x -> x.user.email.equals(p.getName()))
      .orElseThrow(() -> fail(HttpStatus.NOT_FOUND, "Booking not found"));
    rooms.lock(b.room.id);
    if (b.getStatus().equals("EXPIRED")) throw fail(HttpStatus.GONE, "Hold expired. Book the room again.");
    b.expiresAt = null;
    return b;
  }

  @GetMapping("/ratings") List<Object[]> ratings() { return bookings.ratings(); }

  @Transactional @PostMapping("/bookings/{id}/rate") Booking rate(@PathVariable Long id, @RequestParam int stars, Principal p) {
    var b = bookings.findById(id).filter(x -> x.user.email.equals(p.getName()))
      .orElseThrow(() -> fail(HttpStatus.NOT_FOUND, "Booking not found"));
    if (stars < 1 || stars > 5 || !b.getStatus().equals("CONFIRMED") || b.checkIn.isAfter(LocalDate.now()))
      throw fail(HttpStatus.BAD_REQUEST, "Rate 1 to 5 after your confirmed stay begins");
    b.stars = stars;
    return b;
  }

  @GetMapping("/bookings/me") List<Booking> mine(Principal p) { return bookings.findByUserEmail(p.getName()); }
  @GetMapping("/bookings") List<Booking> all() { return bookings.findAll(); }

  @DeleteMapping("/bookings/{id}") void cancel(@PathVariable Long id, Principal p) {
    var b = bookings.findById(id).filter(x -> x.user.email.equals(p.getName()))
      .orElseThrow(() -> fail(HttpStatus.NOT_FOUND, "Booking not found"));
    bookings.delete(b);
  }
}
