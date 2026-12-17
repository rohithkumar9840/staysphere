package com.staysphere;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.security.Principal;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@Entity
class ServiceRequest {
  @Id @GeneratedValue(strategy = GenerationType.IDENTITY) public Long id;
  @ManyToOne @JsonIgnore public User user;
  public String service;
  public LocalDate date;
  public String status = "PENDING";
  public String getGuest() { return user.email; }
}

interface Requests extends JpaRepository<ServiceRequest, Long> {
  List<ServiceRequest> findByUserEmail(String email);
  long countByServiceAndDateAndStatus(String service, LocalDate date, String status);
}

@RestController @RequestMapping("/api/requests")
class RequestApi {
  record Ask(String service, LocalDate date) {}
  private final Requests requests; private final Users users;
  RequestApi(Requests r, Users u) { requests = r; users = u; }

  @PostMapping ServiceRequest add(@RequestBody Ask a, Principal p) {
    if (a.service() == null || a.service().isBlank() || a.date() == null || a.date().isBefore(LocalDate.now()))
      throw Api.fail(HttpStatus.BAD_REQUEST, "Choose a service and a date from today");
    var r = new ServiceRequest();
    r.user = users.findByEmail(p.getName()).orElseThrow();
    r.service = a.service(); r.date = a.date();
    return requests.save(r);
  }

  private static final int DRIVER_BEDS = 4; // change to your real number

  @PostMapping("/{id}/status") ServiceRequest decide(@PathVariable Long id, @RequestParam String value, Principal p) {
    if (!users.findByEmail(p.getName()).orElseThrow().role.equals("ADMIN"))
      throw Api.fail(HttpStatus.FORBIDDEN, "Admins only");
    var r = requests.findById(id).orElseThrow(() -> Api.fail(HttpStatus.NOT_FOUND, "Request not found"));
    if (!value.equals("APPROVED") && !value.equals("REJECTED")) throw Api.fail(HttpStatus.BAD_REQUEST, "Unknown status");
    if (value.equals("APPROVED") && !value.equals(r.status) && r.service.startsWith("Bed for your driver")
        && requests.countByServiceAndDateAndStatus(r.service, r.date, value) >= DRIVER_BEDS)
      throw Api.fail(HttpStatus.CONFLICT, "Drivers room is full on that date");
    r.status = value;
    return requests.save(r);
  }

  @GetMapping List<ServiceRequest> list(Principal p) {
    var u = users.findByEmail(p.getName()).orElseThrow();
    return u.role.equals("ADMIN") ? requests.findAll() : requests.findByUserEmail(u.email);
  }
}
