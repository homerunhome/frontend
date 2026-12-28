import { request } from './http';
import { saveItinerary } from './itineraryPersistence';
import type {
  Coordinate,
  CoursePlaceCandidateRequest,
  CoursePlaceCandidateResponse,
  ItineraryResponse,
  TravelTimeResponse,
  TravelMode,
  ItineraryPlacesEditRequest,
  TourismContentDetail,
} from './types';

export function getItinerary(id: number, signal?: AbortSignal) {
  return request<ItineraryResponse>(`/api/itineraries/${id}`, { signal });
}

export function getCoursePlaceCandidates(body: CoursePlaceCandidateRequest, signal?: AbortSignal) {
  return request<CoursePlaceCandidateResponse>('/api/course-place-candidates', {
    method: 'POST',
    body: JSON.stringify(body),
    signal,
  });
}

export function getTravelTime(origin: Coordinate, destination: Coordinate, transportMode: TravelMode = 'CAR', signal?: AbortSignal) {
  return request<TravelTimeResponse>('/api/travel-times', {
    method: 'POST',
    body: JSON.stringify({ origin, destination, transportMode }),
    signal,
  });
}

export function geocodeAddress(address: string, signal?: AbortSignal) {
  return request<Coordinate>('/api/geocoding', {
    method: 'POST',
    body: JSON.stringify({ address }),
    signal,
  });
}

export function updateItineraryPlaces(id: number, body: ItineraryPlacesEditRequest) {
  return saveItinerary(`/api/itineraries/${id}/places`, 'PUT', body);
}

export function getTourismContentDetail(contentId: string, signal?: AbortSignal) {
  return request<TourismContentDetail>(`/api/tourism/contents/${encodeURIComponent(contentId)}`, { signal });
}
