import React, { lazy, Suspense } from "react";
import styled from "@emotion/styled";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faCalendarAlt,
  faCog,
  faFileAlt,
  faLongArrowRight,
  IconDefinition,
} from "@fortawesome/pro-light-svg-icons";
import { css } from "@emotion/react";
import { outputP3ColorFromRGB } from "../../../helpers/colors";
import { faSearch } from "@fortawesome/pro-regular-svg-icons";
import BottomSheet from "../../../bottomSheet/BottomSheet";
import Discussion from "./discussion/Discussion";
import { useAppDispatch, useAppSelector } from "../../../hooks";
import Settings from "./settings/Settings";
import Loading from "../../../shared/Loading";
import InstallPrompt from "../../install/InstallPrompt";
import { isAfter } from "date-fns";
import Spinner from "../../../shared/Spinner";
import { useTranslation } from "react-i18next";
import Outlook from "../../outlook/Outlook";
import { setWeatherModel } from "../../user/userSlice";
import { WeatherModel } from "./settings/settingEnums";

const ReportMetadata = lazy(() => import("./reportMetadata/ReportMetadata"));

const Container = styled.div`
  padding: 0.7rem 0;

  color: white;

  display: flex;
  flex-direction: column;
  justify-content: space-around;
  gap: 1rem;

  max-width: 570px;
  width: 100%;
  margin: 0 auto;
`;

const Line = styled.div`
  display: flex;
  gap: 1rem;

  > * {
    flex: 1;
    min-width: 0;
  }
`;

const ModelControl = styled.div`
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 0.5rem;
  padding: 1rem;
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.08);
  color: white;
  font-size: 0.85rem;
`;

const ModelLabel = styled.div`
  color: white;
  text-align: left;
`;

const ModelOptions = styled.div`
  display: flex;
  gap: 0.45rem;
  overflow-x: auto;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
`;

const ModelOption = styled.button<{ selected: boolean }>`
  flex: 0 0 auto;
  padding: 0.4rem 0.7rem;
  border: 1px solid rgba(255, 255, 255, 0.25);
  border-radius: 0.5rem;
  background: transparent;
  color: ${({ selected }) => (selected ? "#00ff00" : "var(--text)")};
  font: inherit;
  cursor: pointer;

  ${({ selected }) =>
    selected &&
    `
      border-color: #00ff00;
      background: rgba(0, 255, 0, 0.1);
    `}
`;

export default function Extra() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const weatherModel = useAppSelector((state) => state.user.weatherModel);
  const weather = useAppSelector((state) => state.weather.weather);
  const discussionLastViewed = useAppSelector(
    (state) => state.weather.discussionLastViewed,
  );
  const discussion = useAppSelector((state) => state.weather.discussion);

  const unviewed =
    discussion && typeof discussion === "object"
      ? !discussionLastViewed ||
        isAfter(
          new Date(discussion.issuanceTime),
          new Date(discussionLastViewed),
        )
      : false;

  const gridId =
    weather && typeof weather === "object" && "properties" in weather
      ? `${weather.properties.gridId} `
      : "";

  const modelOptions: [WeatherModel, string][] = [
    [WeatherModel.BestMatch, "Best"],
    [WeatherModel.IFS, "IFS"],
    [WeatherModel.GFS, "GFS"],
    [WeatherModel.HRRR, "HRRR"],
    [WeatherModel.RRFS, "RRFS"],
  ];

  return (
    <Container>
      <InstallPrompt />

      <ModelControl>
        <ModelLabel>{t("Weather model")}</ModelLabel>
        <ModelOptions role="group" aria-label={t("Weather model")}>
          {modelOptions.map(([model, shortLabel]) => (
            <ModelOption
              key={model}
              type="button"
              selected={weatherModel === model}
              aria-pressed={weatherModel === model}
              title={t(model)}
              onClick={() => dispatch(setWeatherModel(model))}
            >
              {shortLabel}
            </ModelOption>
          ))}
        </ModelOptions>
      </ModelControl>

      <BottomSheet
        openButton={
          <Item icon={faCalendarAlt} iconBg={[50, 180, 255]} iconColor="black">
            {t("Extended Forecast")}
          </Item>
        }
        title={t("Extended Forecast")}
      >
        <Outlook />
      </BottomSheet>

      {discussion !== "not-available" ? (
        <BottomSheet
          openButton={
            <Item
              icon={faFileAlt}
              iconBg={[0, 255, 0]}
              iconColor="black"
              flag={unviewed}
              loading={discussion === "pending"}
            >
              {t("Discussion")}
            </Item>
          }
          title={t("Area Forecast Discussion", { officeId: gridId })}
        >
          <Discussion />
        </BottomSheet>
      ) : undefined}

      <Line>
        <BottomSheet
          openButton={
            <Item icon={faSearch} iconBg={[255, 0, 0]}>
              {t("Metadata")}
            </Item>
          }
          title={t("Report Metadata")}
        >
          <Suspense fallback={<Loading />}>
            <ReportMetadata />
          </Suspense>
        </BottomSheet>

        <BottomSheet
          openButton={
            <Item icon={faCog} iconBg={[20, 20, 20]}>
              {t("Settings")}
            </Item>
          }
          title={t("Settings")}
        >
          <Settings />
        </BottomSheet>
      </Line>
    </Container>
  );
}

const ItemContainer = styled("div", {
  shouldForwardProp: (prop) => prop !== "loading",
})<{ selected?: boolean; loading?: boolean }>`
  display: flex;
  align-items: center;
  padding: 1rem;
  background: rgba(255, 255, 255, 0.08);
  text-align: center;
  border-radius: 1rem;
  font-size: 1.1rem;
  font-weight: 300;
  cursor: pointer;

  transition: 100ms linear;
  transition-property: opacity, filter;

  container-type: inline-size;

  ${({ loading }) =>
    loading &&
    css`
      filter: grayscale(1) brightness(60%);
      opacity: 0.5;
    `}
`;

const IconContainer = styled.div<{
  iconBg: [number, number, number];
  iconColor?: string;
  flag?: boolean;
  loading?: boolean;
}>`
  font-size: 1.1rem;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 1.85rem;
  height: 1.85rem;
  position: relative;
  margin-right: 1rem;
  flex-shrink: 0;

  &::before {
    content: "";
    inset: 0;
    position: absolute;
    z-index: -1;
    ${({ iconBg }) => outputP3ColorFromRGB(iconBg, "background")};
    border-radius: 5px;

    transition: background-color 100ms linear;
  }

  ${({ iconColor }) =>
    iconColor &&
    css`
      color: ${iconColor};
    `}

  ${({ flag }) =>
    flag &&
    css`
      &::before {
        mask: radial-gradient(
            circle at calc(100% - 1px) 1px,
            transparent 7.5px,
            #000 8.5px 100%
          )
          50% 50%/100% 100% no-repeat;
      }

      &::after {
        content: "";
        position: absolute;
        top: -3px;
        right: -3px;
        width: 10px;
        height: 10px;
        border-radius: 5px;
        ${outputP3ColorFromRGB([255, 0, 0], "background")}
      }
    `}
`;

const RightArrow = styled(FontAwesomeIcon)`
  margin-left: auto;
  opacity: 0.5;

  @container (max-width: 140px) {
    display: none;
  }
`;

const Text = styled.span`
  text-overflow: ellipsis;
  overflow: hidden;
`;

interface IconProps {
  icon: IconDefinition;
  iconBg: [number, number, number];
  iconColor?: string;
  children?: React.ReactNode;
  flag?: boolean;
  loading?: boolean;
  className?: string;
}

function Item({
  icon,
  iconBg,
  iconColor,
  children,
  flag,
  loading,
  className,
}: IconProps) {
  if (loading) iconBg = [100, 100, 100];

  return (
    <ItemContainer className={className} loading={loading}>
      <IconContainer iconBg={iconBg} iconColor={iconColor} flag={flag}>
        {!loading ? <FontAwesomeIcon icon={icon} /> : <Spinner />}
      </IconContainer>
      <Text>{children}</Text>
      <RightArrow icon={faLongArrowRight} />
    </ItemContainer>
  );
}
