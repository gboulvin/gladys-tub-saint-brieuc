# TUB Saint-Brieuc

Next buses of your stop on the TUB network (Saint-Brieuc Armor Agglomération), in Gladys.

The integration reads the **theoretical timetable** published as open data by the network (GTFS file). It does not know about delays or cancelled buses: the real-time feed of the network is not documented. Cloud access only, no account and no API key. Works in France.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **TUB Saint-Brieuc** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Open the **Configuration** tab of the integration:

- **Stop name**: the name of your stop as in the TUB timetable, for example `Gare Centre`. Case and accents do not matter. Every platform of this name is watched.
- **Line (optional)**: follow one line only (`B`, `teo`...). Empty means every line.
- **Alert before the bus (min)**: delay of the "Bus approaching" trigger (5 by default).
- **Departures listed**: number of departures shown by the device and the widget (5 by default).

Click **Test the stop and the timetable**: the integration tells you the next bus, or suggests similar stop names if yours is not found. Only one stop is followed per installation.

The timetable (1.3 MB) is downloaded once a day and kept in the integration data volume. If the download fails, the previous file is used.

## Usage

The **TUB - stop name** device shows up in the Discovery tab. Add it, then use it on your dashboards and in your scenes:

- **Next bus**: minutes before the next departure (updated every minute);
- **Next departures**: the list, for example `08:00 B → Langueux Poste (5 min)`.

## Scenes and dashboards

- **Trigger "Bus approaching"**: fires once per bus when it leaves within the alert delay. Optional filter: the line. Variables: `line`, `destination`, `minutes`, `time`.
- **Action "Get the next bus"**: reads the next departure, optionally for one line. Outputs: `found`, `minutes`, `line`, `destination`, `time`.
- **Action "Refresh the timetable"**: downloads the network timetable again. Output: `departures`.
- **Widget "Next buses"**: minutes before the next bus, list of the next departures and a refresh button.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-tub-saint-brieuc/issues).
