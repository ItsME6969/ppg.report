import styled from "@emotion/styled";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { getTrimmedCoordinates } from "../helpers/coordinates";
import { useAppSelector } from "../hooks";
import {
  autocomplete,
  LocationBias,
  LocationSuggestion,
  search,
} from "../services/geocode";
import { supportsHover } from "../helpers/device";
import { outputP3ColorFromRGB } from "../helpers/colors";
import SubmitButton, { State } from "./SubmitButton";
import { AxiosError } from "axios";
import { useTranslation } from "react-i18next";

const Container = styled.div`
  position: relative;

  display: flex;

  align-items: center;
  justify-content: center;
  padding: 0 1em;

  max-width: 500px;
  width: 100%;

  @media (display-mode: standalone) {
    padding-top: 1em;
  }
`;

const Form = styled.form`
  flex: 1;

  display: flex;
  position: relative;
  align-items: center;
`;

const Suggestions = styled.ul`
  position: absolute;
  z-index: 2;
  top: calc(100% + 0.25rem);
  left: 0;
  right: 3.75rem;
  margin: 0;
  padding: 0.25rem 0;
  overflow: hidden;
  list-style: none;
  border: 1px solid rgba(0, 183, 255, 0.35);
  border-radius: 1rem;
  background: rgba(0, 17, 32, 0.98);
  box-shadow: 0 0.5rem 1.5rem rgba(0, 0, 0, 0.45);
  backdrop-filter: blur(8px);
`;

const Suggestion = styled.li<{ selected: boolean }>`
  padding: 0.75rem 1.25rem;
  color: var(--text);
  cursor: pointer;
  background: ${({ selected }) =>
    selected ? "rgba(0, 183, 255, 0.16)" : "transparent"};

  & + & {
    border-top: 1px solid rgba(255, 255, 255, 0.08);
  }

  &:hover {
    background: rgba(0, 183, 255, 0.16);
  }
`;

const Input = styled.input`
  background: rgba(0, 0, 0, 0.15);
  appearance: none;
  border: 1px solid rgba(255, 255, 255, 0.5);
  border-radius: 2rem;
  height: 3rem;
  font-size: 1.5em;
  outline: 0;
  padding: 0 2rem;
  color: var(--text);

  backdrop-filter: blur(5px);

  width: 100%;

  margin-right: 1rem;

  font-family: inherit;
  font-weight: 200;

  @media (max-width: 500px) {
    font-size: 1rem;
  }

  &:focus,
  &:hover {
    &:not(:disabled) {
      border-color: #00b7ff;
    }
  }

  &:disabled {
    opacity: 0.75;
  }

  &::placeholder {
    color: var(--text);
    opacity: 1;
  }

  &::-webkit-search-cancel-button,
  &::-webkit-search-decoration {
    -webkit-appearance: none;
    appearance: none;
  }
`;

const Error = styled.div`
  text-align: center;
  font-size: 0.9em;
  margin-top: 1em;

  ${outputP3ColorFromRGB([255, 0, 0])};
`;

export default function Search({ ...rest }) {
  const { t } = useTranslation();
  const locationsLength = useAppSelector(
    (state) => state.user.recentLocations.length,
  );
  const recentLocation = useAppSelector(
    (state) => state.user.recentLocations[0],
  );
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<LocationSuggestion[]>([]);
  const [selectedSuggestion, setSelectedSuggestion] = useState(-1);
  const [locationBias, setLocationBias] = useState<LocationBias | undefined>(
    recentLocation,
  );
  const suggestionsRequest = useRef<AbortController | undefined>(undefined);

  useEffect(() => {
    let active = true;

    // Use GPS only when permission was already granted. This avoids prompting
    // for location access just because the user opened the search box.
    if (!navigator.permissions || !navigator.geolocation) return;

    navigator.permissions
      .query({ name: "geolocation" })
      .then((permission) => {
        if (!active || permission.state !== "granted") return;

        navigator.geolocation.getCurrentPosition(
          (position) => {
            if (!active) return;
            setLocationBias({
              lat: position.coords.latitude,
              lon: position.coords.longitude,
            });
          },
          () => undefined,
          { maximumAge: 300_000, timeout: 5_000 },
        );
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const trimmedQuery = query.trim();
    suggestionsRequest.current?.abort();

    if (trimmedQuery.length < 3 || loading) return;

    const request = new AbortController();
    suggestionsRequest.current = request;
    const timeout = window.setTimeout(async () => {
      try {
        setSuggestions(
          await autocomplete(trimmedQuery, request.signal, locationBias),
        );
      } catch (_e) {
        if (!request.signal.aborted) setSuggestions([]);
      }
    }, 300);

    return () => {
      window.clearTimeout(timeout);
      request.abort();
    };
  }, [query, loading, locationBias]);

  function selectSuggestion(suggestion: LocationSuggestion) {
    suggestionsRequest.current?.abort();
    setSuggestions([]);
    setQuery(suggestion.label);
    navigate(`/${getTrimmedCoordinates(suggestion.lat, suggestion.lon)}`);
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!query.trim()) return;

    setLoading(true);
    setSuggestions([]);

    try {
      const { lat, lon } = await search(query);

      navigate(`/${getTrimmedCoordinates(lat, lon)}`);
    } catch (e) {
      if (e instanceof AxiosError) {
        setError("Please check your internet connection and try again.");
      } else {
        setError("Nothing found, please try again.");
      }
      setLoading(false);
      throw e;
    }
  }

  let state = State.Location;
  if (query) state = State.Submit;
  if (loading) state = State.Loading;

  return (
    <>
      <Container {...rest}>
        <Form onSubmit={submit} action="#">
          <Input
            type="text"
            enterKeyHint="go"
            autoCorrect="off"
            placeholder={t("Search locations")}
            autoFocus={locationsLength === 0 || supportsHover()}
            value={query}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={suggestions.length > 0}
            aria-controls="location-suggestions"
            aria-activedescendant={
              selectedSuggestion >= 0
                ? `location-suggestion-${selectedSuggestion}`
                : undefined
            }
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedSuggestion(-1);
              setError("");
            }}
            onKeyDown={(e) => {
              if (!suggestions.length) return;

              if (e.key === "ArrowDown") {
                e.preventDefault();
                setSelectedSuggestion((current) =>
                  current < suggestions.length - 1 ? current + 1 : 0,
                );
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setSelectedSuggestion((current) =>
                  current > 0 ? current - 1 : suggestions.length - 1,
                );
              } else if (e.key === "Enter" && selectedSuggestion >= 0) {
                e.preventDefault();
                selectSuggestion(suggestions[selectedSuggestion]);
              } else if (e.key === "Escape") {
                setSuggestions([]);
              }
            }}
            disabled={loading}
          />
          <SubmitButton
            state={state}
            onLocationFail={() =>
              setError(
                "Fetching current location failed. Please check app permissions.",
              )
            }
          />
        </Form>
        {suggestions.length > 0 && (
          <Suggestions id="location-suggestions" role="listbox">
            {suggestions.map((suggestion, index) => (
              <Suggestion
                id={`location-suggestion-${index}`}
                key={`${suggestion.lat},${suggestion.lon}`}
                role="option"
                aria-selected={selectedSuggestion === index}
                selected={selectedSuggestion === index}
                onMouseDown={(e) => {
                  e.preventDefault();
                  selectSuggestion(suggestion);
                }}
              >
                {suggestion.label}
              </Suggestion>
            ))}
          </Suggestions>
        )}
      </Container>

      {error && <Error>{error}</Error>}
    </>
  );
}
