# ChargeTide

Version 1.3.3

A simple web app for electric vehicle charging times, real miles left and live battery data.

## New in 1.3.3

- Hide from the bar: each fault code in the list can be hidden from the status bar. It stays in the fault history, and a new code still turns the bar red
- The dongle log now keeps the last 3000 lines (about 25 minutes of driving), as well as the last 300 events

## New in 1.3.2

- Wakes with the vehicle even with the phone locked (for example under Android Auto): when the phone joins the car's Bluetooth, and by a 12 V check at the dongle every 2 minutes for 12 hours after the vehicle goes off. Above 13.2 V means the vehicle is on and charging its 12 V battery
- While the vehicle is off, the dongle stays connected but nothing is asked of the vehicle itself, and the phone is allowed to sleep
- Share log now has a separate list of the last 300 events (connect, stop, wake, trips), as well as the last 400 dongle lines
- ABRP now gets your GPS position

## New in 1.3.1

- Driving off counts as unplugged: once the van is moving, any charge in progress is finished and logged, Plugged in at is cleared, and the charging rate is learned from the logged end of the charge

## New in 1.3

- More than one vehicle: Vauxhall Vivaro-e (and other Stellantis EVs), Hyundai Ioniq 5, Nissan Qashqai 1.6 petrol (2007 to 2013) and other petrol cars on standard OBD. Each vehicle keeps its own trips, charges and settings
- Picks the vehicle by itself from its ID (VIN), or from the dongle, or from your choice on Set up
- Petrol cars: fuel level, coolant, revs, fuel use and mpg worked out from engine air flow, miles left from fuel
- Charging log: start and end %, kWh added, time, and cost at your tariff for home charging. Add the cost for public charges
- 12 V reading every time the dongle connects, with a 7-day average
- Mark trips as GRm or personal, with monthly GRm miles and cost
- Alerts: charge reached, Ready by time while charging, low battery (20% and 10%) or low fuel (15% and 8%)
- Spreadsheet export of trips, charges and daily figures
- I have fills in from the last reading when the vehicle is not answering
- Stops by itself when the vehicle has gone quiet for 5 minutes, even if the dongle stays connected, and gives up on a connection attempt that hangs
- Test my van is now Test my vehicle

## New in 1.2

- Miles per kWh counting fixed: long gaps between reads are left out completely, so the figure no longer drops when the screen is off. The spoiled long-term average is reset once
- Miles left now uses your last 30 miles (once 10 miles have been read), otherwise your long-term average
- Your efficiency on the Trip page: last 30 miles, today, last 7 days, last 30 days, last 12 months, month by month, and recent trips
- Trips end by themselves when the van has been off for 5 minutes. In the background, ChargeTide then saves the trip and stops reading until you open it again
- Android app: the phone's own background timer now drives the reading every 2 seconds, and GPS uses the phone's own location service, so both keep going with the screen off
- Keep screen on switch on the Drive page

## New in 1.1.1

- Stop on the notification now always stops reading and removes the notification
- 12 V battery voltage on the Battery page and in Test my van, read at the OBD socket, with a plain-English health guide

## New in 1.1

- Five pages: Drive (speed, miles left, battery, power), Battery (health, cells, voltage, current, fault history), Trip, Charge and Set up
- Works upright and sideways
- Status light at the top: green Connected, amber Connecting, grey Not connected, red Failed or Fault
- New fault codes make the status bar flash until tapped, show in the notification and stay in the fault history
- Trip page: distance, miles per kWh, energy used, regen, charged and parked, time moving, coasting and stopped, top and average speed, climb and descent
- Black and gold icon
- Android app: simple Android Auto screen with status, miles left, battery and power

## New in 1.0

- Android app (APK) built from the same page: remembers the dongle, reconnects by itself, keeps reading with the screen off (with a notification and a Stop button)
- Web version tries to reconnect to a remembered dongle where Chrome allows it
- Skips the tyre pressure check after a test shows the van does not give tyre pressures

## New in 0.9

- Fault codes from the battery module now show only real faults (failing now, confirmed or pending). Checks the module lists as not finished are counted but not shown as faults

## New in 0.8

- Test my van, fault codes and cell reads now wait for the live reading to pause, so they no longer get mixed up
- Speed comes from the phone's GPS when the van does not give it (the Vivaro-e does not)
- Tells you when ChargeTide was off screen and reading was paused, and logs whether the screen could be kept on
- Export and log show the right version

## New in 0.7

- Charge screen simplified: enter I have, Plugged in at and charger once, then I need and Ready by
- Answers: when it is full, when it reaches your %, and how much you will have by your ready-by time
- Plugged in at stays blank until you press Plugged in now or type a time, and clears after 24 hours
- Cheapest plan never starts before you plug in, and shows Start by or Start between when the cost is the same

## New in 0.6

- Cheapest way to get what I need: suggests when to start charging at home so as much as possible is at your cheap rate, with the cost
- Electricity tariff settings: cheap-rate hours and prices (set up for Octopus Go, 00:30 to 05:30)

## New in 0.5

- Dongle set-up now searches for the battery module in several ways and saves what works
- Dongle log and test results are saved, with a Share log button
- Add a past charge, for charges not started in the app
- Export and import your data
- Send live data to A Better Route Planner (ABRP)
- Read fault codes (read only, nothing is cleared)
- Gentler reading, so the van is never flooded with requests

## Screens

**Charge**

- Miles left now, from your battery health and your own consumption
- Pick a charger: granny, home wallbox, public AC or rapid
- When will I have enough? and How much will I have when I leave?
- Plugged in now and Unplugged now: it learns your real charging rate for each charger from your own charges

**Drive**

- Miles left from any charge %, with your average, worst and best figures
- With a dongle connected: real miles left, charge, energy left, miles per kWh now and for the trip, trip miles and speed
- Tyre pressures, if your vehicle shares them over OBD

**Battery** (dongle needed)

- Battery health, energy left, hottest and coolest cell temperatures, highest and lowest cell voltages
- Every cell's voltage and every cell's health on request

**Set up**

- Connect a Bluetooth LE OBD2 dongle and test which readings your vehicle answers
- Your vehicle's battery, consumption and charging limits, and charger speeds

## Dongle

Needs a Bluetooth LE (BLE) OBD2 dongle and Chrome on Android or a computer. iPhones cannot connect to Bluetooth from a web page.

The battery and tyre codes come from the open OBDb database for Stellantis (Peugeot) electric vehicles. They are not confirmed for every model, so use **Test my van** first.

## Estimates

Until it has learned from your own charges, it assumes 230 V, about 12% loss on a granny lead and 10% on other AC chargers, and on rapid chargers about 78% of the lower of the charger's and vehicle's limit up to 80%, then about a third of that above 80%.

Set up for a Vauxhall Vivaro-e Life Long XL (75 kWh, 69 kWh usable, 11 kW AC, 100 kW rapid). Every figure can be changed on the Set up screen.

## Licence

MIT. See `LICENSE`.
