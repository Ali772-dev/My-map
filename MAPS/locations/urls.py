from django.urls import path
from . import views

urlpatterns = [
    path('map/', views.map_view, name='map'),
    path('favorites/', views.favorite_places_view, name='favorites'),
    path('login/', views.login_view, name='login'),
    path('logout/', views.logout_view, name='logout'),
    path('register/', views.register_view, name='register'),
    path('add-favorite/', views.add_favorite_view, name='add_favorite'),
    path("get_markers/", views.get_markers_view, name="get_markers"),
    path('remove-favorite/<int:id>/', views.remove_favorite_view, name='remove_favorite'),
    path("is_favorite/", views.is_favorite_view, name="is_favorite"),
    path("remove-favorite-by-coords/", views.remove_favorite_by_coords_view, name="remove_favorite_by_coords"),


]