const endpoint = "https://places.googleapis.com/v1/places:searchText";

// Places Text Search returns at most 20 records per page and supports a bounded
// number of pages. Multiple carefully selected query variants/cities are used
// by the discovery service; results are deduplicated by Place ID.
export async function placesTextSearch({ industry, category, city, state = "Rajasthan", pageSize = 20, pageToken }) {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) throw new Error("GOOGLE_PLACES_API_KEY missing. Add it to the root .env file.");
  const query = `${category} in ${city}, ${state}, India`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": key,
      "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress,places.websiteUri,places.nationalPhoneNumber,places.rating,places.userRatingCount,nextPageToken"
    },
    body: JSON.stringify({
      textQuery: query,
      pageSize: Math.min(20, Math.max(1, Number(pageSize) || 20)),
      languageCode: "en",
      regionCode: "IN",
      ...(pageToken ? { pageToken } : {})
    })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data?.error?.message || `Places API returned ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return {
    nextPageToken: data.nextPageToken || null,
    results: (data.places || []).map(place => ({
      placeId: place.id,
      businessName: place.displayName?.text || "Unnamed business",
      industry, businessType: category, address: place.formattedAddress || "",
      city, state, country: "India",
      website: place.websiteUri || "",
      websiteStatus: place.websiteUri ? "available" : "not_found",
      phone: place.nationalPhoneNumber || "",
      googleRating: place.rating, googleReviewCount: place.userRatingCount,
      sourceProvider: "Google Places API",
      sourceUrl: `https://www.google.com/maps/search/?api=1&query_place_id=${encodeURIComponent(place.id)}`,
      discoveredAt: new Date(),
      firstDiscoveredAt: new Date(),
      lastDiscoveredAt: new Date(),
      emailStatus: "not_checked", socialStatus: "not_checked",
      googleListingDate: null, googleListingDateStatus: "not_available"
    }))
  };
}
