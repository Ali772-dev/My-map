from django.shortcuts import render, redirect
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.models import User
from django.contrib import messages
from .models import FavoritePlace, Place
from django.contrib.auth.decorators import login_required
from django.conf import settings
from django.http import JsonResponse

# -----------------------------
# Register
# -----------------------------
def register_view(request):
    if request.method == 'POST':
        username = request.POST['username']
        surname = request.POST.get('surname', '')
        password = request.POST['password']
        password2 = request.POST['password2']

        if password != password2:
            messages.error(request, "Şifrələr eyni deyil!")
            return redirect('register')

        if User.objects.filter(username=username).exists():
            messages.error(request, "Bu istifadəçi adı artıq mövcuddur!")
            return redirect('register')

        user = User.objects.create_user(username=username, password=password)
        user.first_name = username
        user.last_name = surname
        user.save()

        login(request, user)
        return redirect('map')

    return render(request, 'locations/register.html')


# -----------------------------
# Login
# -----------------------------
def login_view(request):
    if request.method == 'POST':
        username = request.POST['username']
        password = request.POST['password']
        user = authenticate(request, username=username, password=password)
        if user:
            login(request, user)
            return redirect('map')
        messages.error(request, "İstifadəçi adı və ya şifrə yanlışdır!")
        return redirect('login')

    return render(request, 'locations/login.html')


# -----------------------------
# Logout
# -----------------------------
def logout_view(request):
    logout(request)
    return redirect('map')


# -----------------------------
# Map view
# -----------------------------
def map_view(request):
    lat = request.GET.get('lat')
    lng = request.GET.get('lng')
    context = {
        'google_maps_api_key': settings.GOOGLE_MAPS_API_KEY,
        'focus_lat': lat,
        'focus_lng': lng
    }
    return render(request, 'locations/map.html', context)


# -----------------------------
# Backend: İstifadəçinin markerlərini gətir
# -----------------------------
@login_required
def get_markers_view(request):
    markers = Place.objects.filter(created_by=request.user)
    data = [{"lat": p.latitude, "lng": p.longitude, "name": p.name} for p in markers]
    return JsonResponse(data, safe=False)


# -----------------------------
# Favoritləri gör
# -----------------------------
@login_required
def favorite_places_view(request):
    favorites = FavoritePlace.objects.filter(user=request.user)
    return render(request, "locations/favorites.html", {"favorites": favorites})


# -----------------------------
# Favorit əlavə et (marker artıq varsa təkrar əlavə etməsin)
# -----------------------------
@login_required
def add_favorite_view(request):
    if request.method == "POST":
        name = request.POST.get("name", "Unknown Place")
        latitude = request.POST.get("latitude")
        longitude = request.POST.get("longitude")

        if name and latitude and longitude:
            exists = FavoritePlace.objects.filter(
                user=request.user,
                latitude=latitude,
                longitude=longitude
            ).exists()
            if not exists:
                FavoritePlace.objects.create(
                    user=request.user,
                    name=name,
                    latitude=latitude,
                    longitude=longitude
                )
            return JsonResponse({"status": "ok"})

    return JsonResponse({"status": "error"}, status=400)


# -----------------------------
# Marker artıq favoritdir yoxlama
# -----------------------------
@login_required
def is_favorite_view(request):
    lat = request.GET.get("lat")
    lng = request.GET.get("lng")
    exists = FavoritePlace.objects.filter(
        user=request.user, latitude=lat, longitude=lng
    ).exists()
    return JsonResponse({"is_favorite": exists})


# -----------------------------
# Favoriti koordinatlara görə sil
# -----------------------------
@login_required
def remove_favorite_by_coords_view(request):
    if request.method == "POST":
        lat = request.POST.get("lat")
        lng = request.POST.get("lng")
        try:
            fav = FavoritePlace.objects.get(user=request.user, latitude=lat, longitude=lng)
            fav.delete()
            return JsonResponse({"status": "ok"})
        except FavoritePlace.DoesNotExist:
            return JsonResponse({"status": "error"}, status=404)
    return JsonResponse({"status": "error"}, status=400)


# -----------------------------
# Favoriti id ilə sil (X simgesi üçün)
# -----------------------------
@login_required
def remove_favorite_view(request, id):
    if request.method in ["DELETE", "POST"]:
        try:
            fav = FavoritePlace.objects.get(id=id, user=request.user)
            fav.delete()
            return JsonResponse({"status": "ok"})
        except FavoritePlace.DoesNotExist:
            return JsonResponse({"status": "error"}, status=404)
    return JsonResponse({"status": "error"}, status=400)
