from django.contrib import admin
from .models import Place, FavoritePlace, SearchHistory

# Register your models here.

admin.site.register(Place)
admin.site.register(FavoritePlace)
admin.site.register(SearchHistory)
