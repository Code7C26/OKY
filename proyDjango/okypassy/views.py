from django.shortcuts import render



# Create your views here.
from django.utils import timezone 
from .models import Publicacion 

def lista_public(request): 
return render(request, 'blog/lista_public.html', {})
