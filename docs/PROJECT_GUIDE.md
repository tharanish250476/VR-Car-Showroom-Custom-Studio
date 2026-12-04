# Project guide: OOP, data structures, DBMS and viva

## 1. Architecture in one paragraph

The browser never decides prices or specifications. Each click sends an option change to
`ShowroomController`, which calls `StudioService`. That service queues a `ChangeRequest`, lets
`CustomisationService` apply it (pushing the old state on an undo stack), asks `PricingService` for a quote,
writes a history row through `ShowroomRepository`, and returns the new configuration and quote as JSON.
JavaScript only draws what Java returned.

## 2. Java OOP, where each idea lives

| Concept | Where | Why it is meaningful |
|---|---|---|
| Abstraction | `Vehicle` (abstract class with abstract `baseAccelerationSeconds()`, `baseRangeKm()`, `baseDownforcePoints()`, `driveTrain()`) | New body styles supply their own figures; `PricingService` only knows `Vehicle`. |
| Inheritance | `ElectricSportsCoupe extends Vehicle` | Reuses id, name, price, battery and motor fields; overrides the performance figures. |
| Interface | `Priceable` (`PaintOption`, `Wheel`, `Vehicle` implement it) | One contract for anything with a rupee price. It also holds the static `formatInr` helper (Indian digit grouping). |
| Polymorphism | `DriveMode` enum: each constant overrides `describe()`; `Vehicle` subclasses override performance methods | Calling the same method gives behaviour specific to the object. |
| Encapsulation | Private fields with getters in every model class; `CustomisationService` hides its lists, maps and session state and returns copies (`List.copyOf`, `CarConfiguration.copy()`) | Callers cannot corrupt internal state. |
| Records | DTOs such as `QuoteDto`, `PresetInfo` | Immutable data carriers for JSON (`PresetInfo` includes the full `CarConfiguration` so the UI highlights active presets). |
| Exceptions | `InvalidConfigurationException` (400), `NotFoundException` (404), `PersistenceException` (500), mapped in `ShowroomExceptionHandler` | Clean error replies instead of stack traces. |
| Dependency injection | Constructor injection through Spring | Services are easy to replace or test. |

## 3. Data structures, where each one is used

| Structure | Class and method | What it does here |
|---|---|---|
| `ArrayList` | `CustomisationService.paints`, `wheels` | Keeps options in display order for the UI. |
| `HashMap` | `paintById`, `wheelById`, `PricingService.featurePrices` | O(1) lookup of an option or a feature price by id. |
| `ArrayDeque` as stack | `SessionState.undo`, `process()` uses `push`, `undo()` uses `pop` | Last change is undone first (LIFO). Capped at 50 entries; the oldest is dropped with `removeLast()`. |
| `Queue` (`ConcurrentLinkedQueue`) | `CustomisationService.requestQueue` | Every change is enqueued and processed in arrival order (FIFO) by one thread at a time, so concurrent browser tabs cannot corrupt a session. |
| `LinkedHashMap` | `PresetService.presets`, `PricingService` breakdown | Insertion order preserved for display and for the PDF. |

## 4. DBMS (SQLite)

Tables, created from `schema.sql` on start-up:

| Table | Purpose | Keys |
|---|---|---|
| `vehicles` | Vehicle info | PK `id` |
| `paint_options`, `wheel_designs`, `drive_modes` | Catalogue | PK `id` |
| `vehicle_prices` | Base and feature prices | PK (`vehicle_id`, `item_key`), FK to `vehicles` |
| `saved_configurations` | Customer builds | PK auto-increment `id`, FKs to `paint_options` and `wheel_designs` |
| `customisation_history` | One row per customer action | PK `id`, index on (`session_id`, `id`) |

Points to explain:

- Catalogue rows are written with `INSERT ... ON CONFLICT DO UPDATE` (upsert), so restarting never duplicates rows and the database always matches the Java catalogue.
- `PRAGMA foreign_keys = ON` is issued on every connection, because SQLite leaves foreign keys off by default.
- All SQL uses `PreparedStatement` with placeholders, which prevents SQL injection. Table names in `countRows` come from a fixed whitelist.
- Saved builds store each option in its own column (first normal form: no lists inside a column) rather than one JSON blob.
- Each repository method opens a connection with try-with-resources so connections always close.
- Prices are stored as integer rupees to avoid floating-point rounding errors.

## 5. Pricing model (illustrative)

Total = base vehicle + paint + wheels + selected features. 0-100 time = base x drive-mode factor + wheel adjustment.
Range = base x drive-mode factor x wheel factor x small penalties for wing, splitter and underglow.
Downforce = base + wheel + drive mode + splitter (12) + wing (22), capped at 100.
Figures are invented for the demo and are not manufacturer-certified.

## 6. What was tested, and what was not

Tested on Windows with JDK 26 (targeting Java 17 bytecode via `maven.compiler.release=17`) and Maven Wrapper 3.9.9:

- **Automated JUnit / Spring Boot tests (`ShowroomTests.java`)**: 4/4 test suites passed (`.\mvnw.cmd test`), covering:
  - Pricing calculations for all builds and drive modes.
  - Undo stack (`ArrayDeque`) ordering, no-op filtering, and concurrent FIFO queue (`ConcurrentLinkedQueue`) processing.
  - Build-vs-base comparison arithmetic and `SimplePdf` binary PDF generation.
  - Full Spring MVC / SQLite end-to-end REST API checks (`GET /api/vehicle`, `GET /api/options`, `GET /api/presets`, `POST /api/session/{sid}/change`, `POST /api/session/{sid}/preset/{id}`, `POST /api/session/{sid}/undo`, `POST /api/session/{sid}/reset`, `POST /api/session/{sid}/save`, `DELETE /api/configs/{id}`, `GET /api/session/{sid}/compare`, `GET /api/session/{sid}/export.pdf`, `GET /api/status`).
- **Packaged JAR & Live Server**: Built `target/smart-car-showroom-1.0.0.jar`, started Tomcat on port 8080, verified automatic `showroom.db` creation with all 7 tables populated, and tested live endpoints via `curl`.

Not tested in an automated headless run (verify interactively in your browser):

- Live physical laptop webcam stream and WebXR headset hardware (the AR demo fallback works when no camera/permission is available).

## 7. Viva questions and answers

**Why Spring Boot and not plain servlets?**
It provides an embedded server, JSON conversion, dependency injection and routing with little configuration, so the code stays focused on the showroom logic.

**Where is abstraction used?**
`Vehicle` is abstract. It declares what every vehicle must provide (base acceleration, range, downforce, drivetrain) and `PricingService` works with that type only.

**Difference between abstraction and encapsulation?**
Abstraction hides complexity behind a simple contract (`Vehicle`). Encapsulation hides data behind private fields and controlled methods (`CarConfiguration` getters and setters).

**Give an example of polymorphism.**
Each `DriveMode` constant overrides `describe()`. The API calls `m.describe()` on whichever constant it has and gets different text.

**Why an interface (`Priceable`) and not a base class?**
`Vehicle`, `Wheel` and `PaintOption` are unrelated things that only share "has a price". An interface adds that ability without forcing a common parent.

**Why use a stack for undo?**
Undo must reverse the most recent change first, which is last-in-first-out. `ArrayDeque.push` and `pop` do that in O(1).

**Why `ArrayDeque` rather than `Stack`?**
`Stack` extends `Vector` and is synchronised and legacy. `ArrayDeque` is faster and is the recommended stack implementation.

**What does the queue do?**
Change requests wait in a FIFO queue and are drained under a lock, so requests from several tabs run one after another and never interleave inside a session.

**Why HashMap for lookups?**
Average O(1) access by id, against O(n) scanning an ArrayList. The ArrayList is kept only for display order.

**Why does the server keep the configuration instead of the browser?**
The Java side is the single source of truth, which makes undo, history, saving and comparison consistent, and it satisfies the requirement that Java owns pricing and customisation logic.

**Why SQLite?**
It is a zero-setup, file-based relational database, ideal for a single-machine demo. The code uses standard JDBC, so another database would need little change.

**What is a foreign key and where is it used?**
A column that must match a primary key in another table. `saved_configurations.paint_id` must exist in `paint_options`. SQLite only enforces this when `PRAGMA foreign_keys = ON`, which the repository sets on every connection.

**What is an upsert and why is it used here?**
`INSERT ... ON CONFLICT DO UPDATE` inserts a row or updates it if the key exists. It keeps catalogue tables in sync with the Java code on every start without duplicates.

**How do you prevent SQL injection?**
Every query that takes input uses `PreparedStatement` placeholders, never string concatenation of user data.

**Why store money as integers?**
Floating-point numbers cannot represent many decimal values exactly. Integer rupees avoid rounding errors.

**How is the 3D car made without model files?**
From Three.js primitives: the body is an extruded side profile with bevels and wheel-arch cut-outs, plus boxes, cylinders and tori for glass, wheels, lights and the wing.

**What does blueprint mode do?**
It makes the paint and glass translucent, shows edge outlines of the body panels, and reveals the battery, motors and suspension groups that are hidden normally.

**How does the AR mode work, and what are its limits?**
It shows the webcam in a video element behind a transparent WebGL canvas, so the car is drawn on top of the live picture. It does not detect surfaces or markers, so the car does not stay anchored to the real world. If permission is denied it uses a demo background.

**How does the PDF export work?**
`SimplePdf` writes a minimal PDF by hand (page, fonts, drawing commands, cross-reference table). No library is needed. The standard PDF fonts have no rupee glyph, so amounts print as "Rs.".

**What would you improve next?**
Real surface tracking with WebXR AR, user accounts, a PostgreSQL option, and loading an optional high-poly glTF car model alongside the procedural coupe.
