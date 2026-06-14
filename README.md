# Product Studio Frontend

This is a separate Vue.js frontend repo for the Laravel Product API.

## What it does

- Lists products with category data
- Creates products
- Updates products
- Deletes products
- Uploads product images
- Lets you change the API base URL in the UI

## Backend requirement

The Laravel backend must be running separately, for example:

```bash
php artisan serve --host=127.0.0.1 --port=8000
```

## Frontend run

You can serve this repo with PHP:

```bash
php -S 127.0.0.1:4173 -t .
```

Then open:

```text
http://127.0.0.1:4173
```

## API base URL

Default value:

```text
http://127.0.0.1:8000/api
```

If your backend runs on another host or port, change it in the UI and click `Save URL`.
