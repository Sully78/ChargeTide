# ChargeTide

A simple web page for working out electric vehicle charging times.

Pick a charger, then use either box:

- **When will I have enough?** Enter I have (%), I need (%) and plugged in at. Shows the time you will reach that charge.
- **How much will I have when I leave?** Enter I have (%), plugged in at and leaving at. Shows the charge you will have when you leave.

**Plugged in now** fills both plug-in times with the current time and asks for your current charge.

Your entries are saved on your own device between visits.

## Chargers

- **Granny:** 3-pin lead, 10 A by default (2.3 kW)
- **Home wallbox:** 7.4 kW by default
- **Public AC:** 22 kW posts by default, limited by the vehicle's own AC limit
- **Rapid:** 100 kW by default, limited by the vehicle's own rapid limit

Set up for a Vauxhall Vivaro-e Life Long XL (75 kWh battery, 69 kWh usable, 11 kW AC, 100 kW rapid). Every figure can be changed under Settings.

## Assumptions

- 230 V mains
- About 12% loss on a granny lead and 10% on other AC chargers
- On rapid chargers the vehicle averages about 78% of the lower of the charger's rating and its own limit up to 80%, then about a third of that above 80%
- Estimates only. Cold weather, battery heating and the vehicle's own settings will change real results.

## Putting it online with GitHub Pages

1. Create a new repository on GitHub and upload these files.
2. Go to **Settings**, then **Pages**.
3. Under **Source**, choose **Deploy from a branch**, pick **main** and **/ (root)**, then save.
4. After a minute or two the page will be live at `https://<your-username>.github.io/<repository-name>/`

On Android, open that link in Chrome and choose **Add to Home screen** to use it like an app.

## Licence

MIT. See `LICENSE`.
