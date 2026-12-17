package com.staysphere;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.Query;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.time.*;
import java.util.*;
import org.springframework.data.jpa.repository.*;

@Entity @Table(name = "users")
class User {
  @Id @GeneratedValue(strategy = GenerationType.IDENTITY) public Long id;
  @Column(unique = true, nullable = false) public String email;
  @JsonIgnore public String password;
  public String role;
  User() {}
  User(String e, String p, String r) { email = e; password = p; role = r; }
}

@Entity
class Room {
  @Id @GeneratedValue(strategy = GenerationType.IDENTITY) public Long id;
  public String name;
  public int capacity;
  public int price;
  public String imageUrl;
  Room() {}
  Room(String n, int c, int p) { name = n; capacity = c; price = p; }
}

@Entity @Table(uniqueConstraints = @UniqueConstraint(columnNames = {"user_id", "idemKey"}))
class Booking {
  @Id @GeneratedValue(strategy = GenerationType.IDENTITY) public Long id;
  @ManyToOne @JsonIgnore public User user;
  @ManyToOne public Room room;
  public LocalDate checkIn, checkOut;
  @JsonIgnore public String idemKey;
  public Instant expiresAt; // null means confirmed
  public Integer stars;
  public String getStatus() {
    return expiresAt == null ? "CONFIRMED" : expiresAt.isAfter(Instant.now()) ? "HELD" : "EXPIRED";
  }
  public String getGuest() { return user.email; }
}

interface Users extends JpaRepository<User, Long> {
  Optional<User> findByEmail(String email);
}

interface Rooms extends JpaRepository<Room, Long> {
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select r from Room r where r.id = ?1")
  Optional<Room> lock(Long id);

  @Query("select r from Room r where r.capacity >= ?3 and not exists (select b from Booking b where b.room = r and b.checkIn < ?2 and b.checkOut > ?1 and (b.expiresAt is null or b.expiresAt > ?4))")
  List<Room> available(LocalDate in, LocalDate out, int guests, Instant now);
}

interface Bookings extends JpaRepository<Booking, Long> {
  List<Booking> findByUserEmail(String email);
  Optional<Booking> findByUserEmailAndIdemKey(String email, String idemKey);

  @Query("select count(b) > 0 from Booking b where b.room.id = ?1 and b.checkIn < ?3 and b.checkOut > ?2 and (b.expiresAt is null or b.expiresAt > ?4)")
  boolean taken(Long roomId, LocalDate in, LocalDate out, Instant now);

  @Query("select b.room.id, avg(b.stars), count(b.stars) from Booking b where b.stars is not null group by b.room.id")
  List<Object[]> ratings();
}
