from django.db import models
from django.contrib.auth.models import User


class Place(models.Model):
    name = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    latitude = models.FloatField()
    longitude = models.FloatField()
    created_by = models.ForeignKey(User, on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        # Xəritədə və admin paneldə sadəcə adı görünsün
        return self.name


class FavoritePlace(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    name = models.CharField(max_length=200, default="Unknown Place")
    latitude = models.FloatField(default=0.0)
    longitude = models.FloatField(default=0.0)
    description = models.TextField(blank=True)  # Sidebar və Favorites üçün
    photo_url = models.URLField(blank=True)     # Foto göstərmək üçün

    def __str__(self):
        # Əvvəl: return f"{self.name} ({self.user.username})"
        # İndi sadəcə adı qaytarır
        return self.name


class SearchHistory(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    query = models.CharField(max_length=200)
    searched_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        # İstəyə bağlı, amma sadəcə sorğu adını qaytarmaq daha səliqəlidir
        return self.query
