export type JourneyFields = {
  arrivalPlace: string;
  arrivalAt: string;
  departurePlace: string;
  departureAt: string;
};

export type JourneyErrors = Partial<Record<keyof JourneyFields, string>>;

export function validateJourney(value: JourneyFields): JourneyErrors {
  const errors: JourneyErrors = {};
  if (!value.arrivalPlace.trim()) errors.arrivalPlace = '도착 장소를 입력하거나 가는 열차를 선택해 주세요.';
  if (!value.departurePlace.trim()) errors.departurePlace = '귀가 출발 장소를 입력하거나 돌아오는 열차를 선택해 주세요.';
  const arrival = Date.parse(value.arrivalAt);
  const departure = Date.parse(value.departureAt);
  if (!Number.isFinite(arrival)) errors.arrivalAt = '도착 날짜와 시각을 확인해 주세요.';
  if (!Number.isFinite(departure)) errors.departureAt = '귀가 날짜와 시각을 확인해 주세요.';
  if (Number.isFinite(arrival) && Number.isFinite(departure) && departure <= arrival) {
    errors.departureAt = '귀가 출발은 도착보다 늦어야 해요. 날짜와 시각을 확인해 주세요.';
  }
  return errors;
}
