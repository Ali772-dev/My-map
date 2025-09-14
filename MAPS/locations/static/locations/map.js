let map;
let markers = [];
let currentMarker = null;
let userMarker = null;
let directionsService, directionsRenderer;

// Google Maps callback
window.initMap = function() {
    let lastFocus = { lat: 40.4093, lng: 49.8671 }; // Bakı
    const urlParams = new URLSearchParams(window.location.search);
    const latParam = parseFloat(urlParams.get('lat'));
    const lngParam = parseFloat(urlParams.get('lng'));
    const focusFavorite = !isNaN(latParam) && !isNaN(lngParam);

    if (focusFavorite) lastFocus = { lat: latParam, lng: lngParam };

    map = new google.maps.Map(document.getElementById("map"), {
        center: lastFocus,
        zoom: 15,
    });

    directionsService = new google.maps.DirectionsService();
    directionsRenderer = new google.maps.DirectionsRenderer({ suppressMarkers: false });
    directionsRenderer.setMap(map);

    // Marker əlavə et kliklə
    map.addListener("click", (e) => addMarker({ lat: e.latLng.lat(), lng: e.latLng.lng() }, true));

    loadMarkersFromBackend();

    // İstifadəçi mövqeyi
    trackUserLocation(focusFavorite);

    // "Mənim mövqeyim" düyməsi
    const myLocBtn = document.getElementById("my-location-btn");
    if (myLocBtn) {
        myLocBtn.onclick = () => {
            if (userMarker) {
                map.setCenter(userMarker.getPosition());
                clearURLParams();
            }
        };
    }
};

// Marker əlavə et
function addMarker(location, clearOld = false) {
    if (clearOld) {
        markers.forEach(m => m.setMap(null));
        markers = [];
    }

    const marker = new google.maps.Marker({
        position: location,
        map: map,
        title: "Yüklənir..."
    });

    markers.push(marker);
    updateSidebar(marker);

    let clickTimeout;
    marker.addListener("click", () => {
        clickTimeout = setTimeout(() => {
            marker.setMap(null);
            markers = markers.filter(m => m !== marker);
            hideSidebar();
            clearURLParams();
        }, 250);
    });

    marker.addListener("dblclick", () => {
        clearTimeout(clickTimeout);
        toggleFavorite(marker);
    });
}

// Sidebar update
function updateSidebar(marker) {
    currentMarker = marker;
    const sidebar = document.getElementById("sidebar");
    sidebar.style.display = "block";

    const photosDiv = document.getElementById("place-photos");
    const nameEl = document.getElementById("place-name");
    const addressEl = document.getElementById("place-address");
    const phoneEl = document.getElementById("place-phone");
    const coordsEl = document.getElementById("place-coords");
    const sidebarFavBtn = document.getElementById("sidebar-favorite-btn");
    const directionsBtn = document.getElementById("sidebar-directions-btn");
    const routeInfoDiv = document.getElementById("route-info");
    const drivingInfo = document.getElementById("driving-info");
    const walkingInfo = document.getElementById("walking-info");

    photosDiv.innerHTML = "<p>Yüklənir...</p>";
    nameEl.textContent = "Yüklənir...";
    addressEl.textContent = "";
    phoneEl.textContent = "";
    coordsEl.textContent = "";
    routeInfoDiv.style.display = "none";

    const geocoder = new google.maps.Geocoder();
    geocoder.geocode({ location: marker.getPosition() }, (results, status) => {
        if (status === "OK" && results[0]) {
            const address = results[0].formatted_address;
            const service = new google.maps.places.PlacesService(map);
            service.textSearch({ query: address }, (places, status) => {
                if (status === google.maps.places.PlacesServiceStatus.OK && places[0]) {
                    const place = places[0];
                    if (place.photos && place.photos.length > 0) photosDiv.innerHTML = `<img src="${place.photos[0].getUrl({maxWidth:300})}"/>`;
                    else photosDiv.innerHTML = "";

                    nameEl.textContent = place.name || "Ad tapılmadı";
                    addressEl.textContent = address;
                    coordsEl.textContent = `Lat: ${marker.getPosition().lat().toFixed(6)}, Lng: ${marker.getPosition().lng().toFixed(6)}`;
                    marker.setTitle(place.name || "Ad tapılmadı");

                    service.getDetails({ placeId: place.place_id }, (details, status) => {
                        if (status === google.maps.places.PlacesServiceStatus.OK && details.formatted_phone_number)
                            phoneEl.textContent = "Tel: " + details.formatted_phone_number;
                        else phoneEl.textContent = "";
                    });

                    checkIfFavorite(marker);
                } else {
                    nameEl.textContent = "Məlumat tapılmadı";
                    addressEl.textContent = address;
                    coordsEl.textContent = `Lat: ${marker.getPosition().lat().toFixed(6)}, Lng: ${marker.getPosition().lng().toFixed(6)}`;
                    photosDiv.innerHTML = "";
                    sidebarFavBtn.textContent = "❤️ Favoritə əlavə et";
                }
            });
        } else {
            nameEl.textContent = "Ünvan tapılmadı";
            photosDiv.innerHTML = "";
            addressEl.textContent = "";
            phoneEl.textContent = "";
            coordsEl.textContent = "";
            sidebarFavBtn.textContent = "❤️ Favoritə əlavə et";
        }
    });

    directionsBtn.onclick = () => {
        if (!userMarker) { alert("Sənin mövqeyin tapılmadı!"); return; }
        showRoute(userMarker.getPosition(), marker.getPosition());
        setURLParams(marker.getPosition());
    };
}

// Favorites
function checkIfFavorite(marker) {
    const sidebarFavBtn = document.getElementById("sidebar-favorite-btn");
    const lat = marker.getPosition().lat();
    const lng = marker.getPosition().lng();

    fetch(`/locations/is_favorite/?lat=${lat}&lng=${lng}`)
        .then(res => res.json())
        .then(data => {
            if (data.is_favorite) {
                sidebarFavBtn.textContent = "❌ Favoritdən sil";
                sidebarFavBtn.onclick = () => removeFavoriteByCoords(marker);
            } else {
                sidebarFavBtn.textContent = "❤️ Favoritə əlavə et";
                sidebarFavBtn.onclick = () => addToFavorites(marker);
            }
        });
}

function addToFavorites(marker) {
    const name = marker.getTitle() || "Unknown Place";
    const lat = marker.getPosition().lat();
    const lng = marker.getPosition().lng();
    const formData = new FormData();
    formData.append("name", name);
    formData.append("latitude", lat);
    formData.append("longitude", lng);

    fetch("/locations/add-favorite/", {
        method: "POST",
        headers: { "X-CSRFToken": getCookie("csrftoken") },
        body: formData
    })
    .then(res => res.json())
    .then(data => {
        if (data.status === "ok") { alert("Favoritə əlavə olundu!"); checkIfFavorite(marker); }
        else alert("Xəta baş verdi!");
    });
}

function removeFavoriteByCoords(marker) {
    const lat = marker.getPosition().lat();
    const lng = marker.getPosition().lng();
    const formData = new FormData();
    formData.append("lat", lat);
    formData.append("lng", lng);

    fetch("/locations/remove-favorite-by-coords/", {
        method: "POST",
        headers: { "X-CSRFToken": getCookie("csrftoken") },
        body: formData
    })
    .then(res => res.json())
    .then(data => {
        if (data.status === "ok") {
            alert("Favoritdən silindi!");
            checkIfFavorite(marker);
            clearURLParams(); // Favorit silindikdə URL silinir
            if (userMarker) map.setCenter(userMarker.getPosition());
        } else alert("Xəta baş verdi!");
    });
}

function toggleFavorite(marker) {
    const sidebarFavBtn = document.getElementById("sidebar-favorite-btn");
    if (sidebarFavBtn.textContent.includes("❤️")) addToFavorites(marker);
    else removeFavoriteByCoords(marker);
}

function hideSidebar() {
    document.getElementById("sidebar").style.display = "none";
    cancelRoute();
    clearURLParams();
}

function loadMarkersFromBackend() {
    fetch("/locations/get_markers/")
        .then(res => res.json())
        .then(data => { data.forEach(m => addMarker({ lat: m.lat, lng: m.lng }, false)); })
        .catch(err => console.error(err));
}

function getCookie(name) {
    let cookieValue = null;
    if (document.cookie && document.cookie !== "") {
        document.cookie.split(";").forEach(cookie => {
            cookie = cookie.trim();
            if (cookie.startsWith(name + "=")) cookieValue = decodeURIComponent(cookie.substring(name.length + 1));
        });
    }
    return cookieValue;
}

// User location
function trackUserLocation(skipCenter = false) {
    if (navigator.geolocation) {
        navigator.geolocation.watchPosition(
            (position) => {
                const pos = { lat: position.coords.latitude, lng: position.coords.longitude };
                if (!userMarker) {
                    userMarker = new google.maps.Marker({
                        position: pos,
                        map: map,
                        title: "Sənin mövqeyin",
                        icon: { path: google.maps.SymbolPath.CIRCLE, scale: 10, fillColor: "#4285F4", fillOpacity: 0.9, strokeWeight: 2, strokeColor: "#ffffff" }
                    });
                    if (!skipCenter) map.setCenter(pos);
                } else {
                    userMarker.setPosition(pos);
                }
            },
            (error) => console.error("Geolocation error:", error),
            { enableHighAccuracy: true, maximumAge: 10000, timeout: 5000 }
        );
    }
}

// URL parametrlər
function setURLParams(position) {
    const url = new URL(window.location);
    url.searchParams.set("lat", position.lat());
    url.searchParams.set("lng", position.lng());
    window.history.replaceState({}, "", url);
}

function clearURLParams() {
    const url = new URL(window.location);
    url.searchParams.delete("lat");
    url.searchParams.delete("lng");
    window.history.replaceState({}, "", url);
}

// Yol tarifi
function showRoute(startPos, endPos) {
    const routeInfoDiv = document.getElementById("route-info");
    const drivingInfo = document.getElementById("driving-info");
    const walkingInfo = document.getElementById("walking-info");
    routeInfoDiv.style.display = "block";

    directionsService.route({ origin: startPos, destination: endPos, travelMode: google.maps.TravelMode.DRIVING },
        (result, status) => {
            if (status === google.maps.DirectionsStatus.OK) {
                directionsRenderer.setDirections(result);
                const leg = result.routes[0].legs[0];
                drivingInfo.textContent = `Avtomobil: ${leg.distance.text}, təxmini ${leg.duration.text}`;
            } else {
                drivingInfo.textContent = "Avtomobil: Marşrut tapılmadı";
            }
        }
    );

    directionsService.route({ origin: startPos, destination: endPos, travelMode: google.maps.TravelMode.WALKING },
        (result, status) => {
            if (status === google.maps.DirectionsStatus.OK) {
                const leg = result.routes[0].legs[0];
                walkingInfo.textContent = `Piyada: ${leg.distance.text}, təxmini ${leg.duration.text}`;
            } else {
                walkingInfo.textContent = "Piyada: Marşrut tapılmadı";
            }
        }
    );

    addCancelRouteButton();
}

function cancelRoute() {
    directionsRenderer.setDirections({ routes: [] });
    document.getElementById("route-info").style.display = "none";
    removeCancelRouteButton();
}

function addCancelRouteButton() {
    if (!document.getElementById("cancel-route-btn")) {
        const btn = document.createElement("button");
        btn.id = "cancel-route-btn";
        btn.textContent = "Yol Tarifini Ləğv Et";
        btn.style.backgroundColor = "#f44336";
        btn.style.color = "white";
        btn.style.border = "none";
        btn.style.borderRadius = "6px";
        btn.style.padding = "8px 12px";
        btn.style.cursor = "pointer";
        btn.style.marginTop = "8px";
        btn.onclick = cancelRoute;
        document.getElementById("sidebar").appendChild(btn);
    }
}

function removeCancelRouteButton() {
    const btn = document.getElementById("cancel-route-btn");
    if (btn) btn.remove();
}

// Bütün markerləri təmizlə
function clearAllMarkers() {
    markers.forEach(m => m.setMap(null));
    markers = [];
    hideSidebar();
}
