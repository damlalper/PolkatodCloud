# Docker Setup Guide

## Prerequisites

1. **Docker Desktop** yüklü olmalı
   - Windows için: https://www.docker.com/products/docker-desktop/
   - Docker Desktop'ı indirip yükleyin
   - Yükleme sonrası Docker Desktop'ı başlatın

2. **Docker Compose** (Docker Desktop ile birlikte gelir)

## Projeyi Başlatma

### 1. Docker Desktop'ı Başlatın
- Docker Desktop uygulamasını açın
- Sistem tray'de Docker ikonunun yeşil olduğundan emin olun

### 2. Projeyi Başlatın

```bash
# Tüm servisleri başlat (PostgreSQL, Backend, Frontend)
docker-compose up -d

# Logları görmek için
docker-compose up

# Arka planda çalıştırmak için
docker-compose up -d
```

### 3. Servisleri Kontrol Edin

```bash
# Çalışan container'ları listele
docker-compose ps

# Logları görüntüle
docker-compose logs -f

# Belirli bir servisin loglarını görüntüle
docker-compose logs -f backend
docker-compose logs -f frontend
```

### 4. Veritabanını Başlatın

```bash
# Backend container'ına gir
docker-compose exec backend sh

# Veritabanı migration'larını çalıştır
npm run migrate

# Seed data ekle (opsiyonel)
npm run seed
```

### 5. Erişim URL'leri

- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:5000/api
- **WebSocket**: ws://localhost:5000/ws
- **PostgreSQL**: localhost:5432
- **Grafana** (opsiyonel): http://localhost:3001
- **Prometheus** (opsiyonel): http://localhost:9090

## Servisleri Durdurma

```bash
# Tüm servisleri durdur
docker-compose down

# Volume'ları da silmek için
docker-compose down -v
```

## Sorun Giderme

### Port zaten kullanılıyor hatası
```bash
# Port'u kullanan process'i bul
netstat -ano | findstr :5000
netstat -ano | findstr :3000

# Process'i sonlandır veya docker-compose.yml'de port'u değiştir
```

### Container'lar başlamıyor
```bash
# Logları kontrol et
docker-compose logs

# Container'ları yeniden oluştur
docker-compose up -d --build --force-recreate
```

### Veritabanı bağlantı hatası
```bash
# PostgreSQL container'ının çalıştığını kontrol et
docker-compose ps postgres

# PostgreSQL loglarını kontrol et
docker-compose logs postgres
```

## Geliştirme Modu

Geliştirme sırasında hot-reload için:

```bash
# Backend ve frontend'i ayrı terminal'lerde çalıştır
# Terminal 1:
cd backend && npm run dev

# Terminal 2:
cd frontend && npm run dev

# Sadece PostgreSQL için Docker kullan
docker-compose up -d postgres
```

## Production Build

```bash
# Production build oluştur
docker-compose -f docker-compose.yml build

# Production modda başlat
docker-compose -f docker-compose.yml up -d
```


