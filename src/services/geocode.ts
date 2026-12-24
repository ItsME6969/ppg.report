import axios from "axios";
import Geocode from "../models/Geocode";

export interface LocationSuggestion {
  lat: number;
  lon: number;
  label: string;
}

export interface LocationBias {
  lat: number;
  lon: number;
}

interface PhotonFeature {
  geometry?: {
    coordinates?: [number, number];
  };
  properties?: {
    name?: string;
    city?: string;
    district?: string;
    county?: string;
    state?: string;
    country?: string;
  };
}

function photonLabel(properties: PhotonFeature["properties"] = {}) {
  const place = [
    properties.name,
    properties.city ?? properties.district ?? properties.county,
    properties.state,
    properties.country,
  ].filter(
    (value, index, values): value is string =>
      Boolean(value) && values.indexOf(value) === index,
  );

  return place.join(", ");
}

function photonSuggestion(feature: PhotonFeature): LocationSuggestion | null {
  const [lon, lat] = feature.geometry?.coordinates ?? [];
  if (typeof lat !== "number" || typeof lon !== "number") return null;

  return {
    lat,
    lon,
    label: photonLabel(feature.properties),
  };
}

export async function autocomplete(
  q: string,
  signal?: AbortSignal,
  bias?: LocationBias,
): Promise<LocationSuggestion[]> {
  const params: Record<string, string | number> = { q, limit: 5 };
  if (bias) {
    params.lat = bias.lat;
    params.lon = bias.lon;
    params.zoom = 8;
    params.location_bias_scale = 0.2;
  }

  const { data } = await axios.get<{ features?: PhotonFeature[] }>(
    "https://photon.komoot.io/api/",
    {
      params,
      signal,
    },
  );

  return (data.features ?? [])
    .map(photonSuggestion)
    .filter(
      (suggestion): suggestion is LocationSuggestion => suggestion !== null,
    )
    .filter((suggestion) => suggestion.label.length > 0);
}

export async function reverse(lat: number, lon: number): Promise<Geocode> {
  // TODO type response (it's weird)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let data: any;

  try {
    data = (
      await axios.get("/api/position/reverse", {
        params: {
          format: "jsonv2",
          lat,
          lon,
        },
      })
    ).data;
  } catch (_e) {
    data = {};
  }

  // Coordinates in ocean? API down?
  if (!data.address || !data)
    return { lat, lon, label: `${lat}, ${lon}`, isFallbackLabel: true };

  let subject =
    data.address.aeroway ??
    data.address.town ??
    data.address.village ??
    data.address.borough ??
    data.address.city ??
    data.address.suburb ??
    data.address.neighbourhood ??
    data.address.hamlet ??
    data.address.municipality ??
    data.address.county;

  const state =
    data.address.state ??
    data.address.province ??
    data.address.region ??
    data.address.county ??
    data.address.city;

  if (subject === state) {
    if (subject === data.address.city) {
      subject =
        data.address.neighbourhood ??
        data.address.hamlet ??
        data.address.municipality ??
        data.address.county;
    } else subject = "";
  }

  const label = [
    subject ? `${subject},` : "",
    state,
    data.address.postcode,
  ].filter((x) => x);

  if (label.length === 0) label.push(data.address.country);

  return {
    lat,
    lon,
    label: label.join(" "),
  };
}

export async function search(q: string): Promise<{ lat: number; lon: number }> {
  const { data } = await axios.get("/api/position/search", {
    params: {
      format: "jsonv2",
      limit: 1,
      q,
    },
  });

  if (!data[0]) throw new Error("No data found matching query");

  return {
    lat: +data[0].lat,
    lon: +data[0].lon,
  };
}
