from django.contrib.auth import authenticate, login, logout
from django.db import IntegrityError
from django.http import HttpResponseRedirect
from django.shortcuts import render, redirect, get_object_or_404
from django.urls import reverse
from django.contrib.auth.decorators import login_required
from django.contrib import messages
from decimal import Decimal

from .models import User, Listing, Comment, Watchlist, Bid
from .forms import CreateListingForm


def index(request):
    active_listings = Listing.objects.filter(is_active=True)
    watchlist_count = request.session.get("watchlist_count", 0)

    return render(request, "auctions/index.html", {
        "listings": active_listings,
        "watchlist_count": watchlist_count
    })


def login_view(request):
    if request.method == "POST":
        username = request.POST["username"]
        password = request.POST["password"]
        user = authenticate(request, username=username, password=password)

        if user is not None:
            login(request, user)
            return HttpResponseRedirect(reverse("index"))
        else:
            return render(request, "auctions/login.html", {
                "message": "Invalid username and/or password."
            })
    else:
        return render(request, "auctions/login.html")


def logout_view(request):
    logout(request)
    return HttpResponseRedirect(reverse("index"))


def register(request):
    if request.method == "POST":
        username = request.POST["username"]
        email = request.POST["email"]
        password = request.POST["password"]
        confirmation = request.POST["confirmation"]

        if password != confirmation:
            return render(request, "auctions/register.html", {
                "message": "Passwords must match."
            })

        try:
            user = User.objects.create_user(username, email, password)
            user.save()
        except IntegrityError:
            return render(request, "auctions/register.html", {
                "message": "Username already taken."
            })

        login(request, user)
        return HttpResponseRedirect(reverse("index"))
    else:
        return render(request, "auctions/register.html")


@login_required
def create_listing(request):
    if request.method == 'POST':
        form = CreateListingForm(request.POST, request.FILES)
        if form.is_valid():
            listing = form.save(commit=False)
            listing.creator = request.user
            listing.save()
            return redirect('index')
    else:
        form = CreateListingForm()

    return render(request, 'auctions/create_listing.html', {
        'form': form
    })


@login_required
def listing(request, listing_id):
    product = get_object_or_404(Listing, pk=listing_id)
    in_watchlist = Watchlist.objects.filter(user=request.user, listing=product).exists()

    highest_bid = product.bids.order_by('-amount').first()
    current_bid = highest_bid.amount if highest_bid else None

    if request.method == "POST":

        if "close_auction" in request.POST:
            if request.user == product.creator and product.is_active:
                product.is_active = False
                if highest_bid:
                    product.winner = highest_bid.bidder
                product.save()
                messages.success(request, "Auction closed successfully!")


        elif "bid_submit" in request.POST:
            if not product.is_active:
                messages.error(request, "This listing is closed. No new bids allowed.")
            else:
                try:
                    bid_amount = Decimal(request.POST["bid"])
                    current = current_bid if current_bid is not None else product.starting_bid
                    if bid_amount <= current:
                        messages.error(request, f"You must place a bid higher than the current bid (${current}).")
                    else:
                        Bid.objects.create(bidder=request.user, listing=product, amount=bid_amount)
                        messages.success(request, f"Your bid of ${bid_amount} was placed successfully!")
                except:
                    messages.error(request, "Invalid bid amount.")


        elif "comment_submit" in request.POST:
            content = request.POST["comment"].strip()
            if content:
                Comment.objects.create(user=request.user, listing=product, content=content)
                messages.success(request, "Comment added!")
            else:
                messages.error(request, "Comment cannot be empty.")


        elif "watchlist_submit" in request.POST:
            if in_watchlist:
                Watchlist.objects.filter(user=request.user, listing=product).delete()
                messages.success(request, "Removed from your watchlist.")
            else:
                Watchlist.objects.create(user=request.user, listing=product)
                messages.success(request, "Added to your watchlist!")
            request.session["watchlist_count"] = Watchlist.objects.filter(user=request.user, is_unread=True).count()

        return redirect("listing", listing_id=product.id)


    comments = product.comments.all().order_by("-created_at")
    bids = product.bids.all().order_by("-amount")

    return render(request, "auctions/listing.html", {
        "product": product,
        "comments": comments,
        "bids": bids,
        "in_watchlist": in_watchlist,
        "current_bid": current_bid
    })



@login_required
def watchlist(request):
    items = request.user.watchlist_items.all()

    Watchlist.objects.filter(user=request.user, is_unread=True).update(is_unread=False)
    request.session["watchlist_count"] = 0

    return render(request, "auctions/watchlist.html", {
        "items": items
    })


@login_required
def categories(request):
    CATEGORY_CHOICES = [
        ('electronics', 'Electronics'),
        ('fashion', 'Fashion'),
        ('home', 'Home'),
        ('books', 'Books'),
        ('toys', 'Toys'),
    ]

    selected_category = request.GET.get('category')

    if selected_category:
        listings = Listing.objects.filter(category=selected_category, is_active=True)
    else:
        listings = []

    return render(request, "auctions/categories.html", {
        "categories": CATEGORY_CHOICES,
        "listings": listings,
        "selected_category": selected_category
    })
