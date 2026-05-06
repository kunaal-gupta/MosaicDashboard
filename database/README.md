# Database Notes

## `PropertyNote`

The property notes feature is backed by the `PropertyNote` table defined in `migrations/001_create_property_notes.sql`.

| Column | Purpose |
| --- | --- |
| `id` | Primary key for the note. |
| `property_id` | Foreign key to `Property.id`, shared by inventory and sales property rows. |
| `user_id` | Foreign key to `User.id`; agents can only edit or delete their own notes. |
| `note` | Note body. |
| `created_at` | Creation timestamp. |
| `updated_at` | Last update timestamp. |

The current Vite demo persists notes through the app state/local storage adapter, and the migration provides the backend table contract for environments with a real database.
