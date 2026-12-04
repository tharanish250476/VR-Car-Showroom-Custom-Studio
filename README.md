# SmartCarShowroom

A futuristic AR/VR smart car showroom and customisation studio. Java 17 and Spring Boot do the work
(pricing, customisation, undo, comparison, presets, database, PDF export); the browser draws a procedural
3D electric coupe with Three.js.

## Run

Requirements: JDK 17 or newer (tested with JDK 26 targeting Java 17 bytecode), and internet access the first
time (Maven downloads dependencies; the browser loads Three.js r128 and two Google fonts from CDNs).

With Maven installed globally:

```bash
mvn spring-boot:run
```

Or using the included Maven Wrapper (works even without Maven installed globally):

```powershell
.\mvnw.cmd spring-boot:run
```

Open `http://localhost:8080`. The SQLite file `showroom.db` and all 7 tables are created automatically
in the project directory on startup. Delete `showroom.db` to reset saved builds and history.

If the top-right badge reads `Java API connected` and the Nyx GT Coupe is rotating on the turntable,
everything is wired up.

## Features

| Area | What you get |
|---|---|
| Customise | 6 paints, 3 wheel designs, carbon front splitter, active rear wing, underglow, cabin ambient lighting, 4 lighting colours, 3 drive modes. Every click goes to the Java API and the 3D car and price update from the reply. |
| Presets | Base Commuter, Street Performance, Track Edition (active preset highlights automatically). |
| Camera | Mouse orbit, scroll & +/- zoom buttons, 3/4 view, wheel close-up, rear aero, driver cockpit, auto rotate. |
| Blueprint mode | Translucent body, glowing holographic outlines, floor battery pack with cells & HV busbars, dual motors, coilover suspension. |
| Hotspots | Battery Core, Aero Wing, Forged Wheels, LED Matrix with engineering info panels. |
| AR camera | Live laptop webcam behind a transparent 3D car, floating price/spec HUD, yaw & size sliders, reset pose, demo backdrop if camera is denied. |
| VR showroom | Mouse-orbit dealership with laptop fallback; WebXR headset button appears when browser reports `immersive-vr` support. |
| Data | Save, list, load and delete builds (SQLite), per-session history, undo, reset, build-vs-base comparison, PDF specification sheet. |

All performance figures are illustrative simulated values, not manufacturer-certified specifications.

The AR mode is a laptop webcam overlay. It does not detect physical surfaces or track markers.

## REST API

| Method and path | Purpose |
|---|---|
| GET `/api/vehicle`, `/api/options`, `/api/presets`, `/api/config/default` | Catalogue |
| POST `/api/quote` | Price any configuration (body is a configuration JSON) |
| GET `/api/session/{sid}` | Current configuration, quote, undo depth |
| POST `/api/session/{sid}/change` | Body `{"option":"paint","value":"neon-cobalt"}` |
| POST `/api/session/{sid}/preset/{id}` | `base-commuter`, `street-performance`, `track-edition` |
| POST `/api/session/{sid}/undo`, `/reset` | Undo last change, reset to default |
| POST `/api/session/{sid}/save` | Body `{"name":"My build"}`, stores in SQLite |
| POST `/api/session/{sid}/load/{id}` | Load a saved build into the session |
| GET `/api/session/{sid}/compare` | Build vs Base Commuter, price and spec differences |
| GET `/api/session/{sid}/history` | Last 20 customisation steps from SQLite |
| GET `/api/session/{sid}/export.pdf` | One-page specification sheet PDF |
| GET `/api/configs`, `/api/configs/{id}` | List or get saved builds |
| DELETE `/api/configs/{id}` | Delete a saved build |
| GET `/api/status` | Queue counters and row count of every SQLite table |

Valid `option` names: `paint`, `wheel`, `driveMode`, `carbonSplitter`, `activeRearWing`, `underglow`,
`cabinAmbient`, `lighting`.

## Project layout

```text
SmartCarShowroom/
├── pom.xml
├── mvnw.cmd
├── .mvn/wrapper/maven-wrapper.properties
├── README.md
├── docs/PROJECT_GUIDE.md   OOP, data structures, DBMS explanations and viva Q&A
└── src/
    ├── main/
    │   ├── java/com/showroom/
    │   │   ├── SmartCarApplication.java
    │   │   ├── config/ShowroomConfig.java
    │   │   ├── controller/ShowroomController.java
    │   │   ├── dto/
    │   │   ├── exception/
    │   │   ├── model/
    │   │   ├── repository/ShowroomRepository.java
    │   │   └── service/
    │   └── resources/
    │       ├── application.properties
    │       ├── schema.sql
    │       └── static/
    │           ├── index.html
    │           ├── css/style.css
    │           └── js/ (showroom3d.js, customizer.js, camera.js, app.js)
    └── test/java/com/showroom/ShowroomTests.java
```
