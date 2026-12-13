# ChargeTide

Version 0.4

A simple web app for electric vehicle charging times, real miles left and live battery data.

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
