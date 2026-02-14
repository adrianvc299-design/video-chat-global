# **App Name**: RanTok Video Chat

## Core Features:

- Random Video Calling: Initiate live WebRTC video calls with randomly matched users, with 'swipe up' gesture to connect with a new person.
- Gender-based Matching: Filter potential video chat partners by 'Chico' (male) or 'Chica' (female) using dedicated buttons.
- User Profiles & Gallery: Display user profiles featuring a brief biography and a photo gallery, with images stored securely via Firebase Storage.
- User Reporting & Blocking: Enable users to report inappropriate behavior or block other users they don't wish to interact with.
- Admin Dashboard: A private, password-protected administration panel to supervise user reports, verify user accounts, and manage chat activities.
- AI Content Moderation Tool: A generative AI tool to assist administrators in quickly reviewing reported content or profiles for potential violations, suggesting appropriate actions.
- Jitsi Meet Integration: Integrate the external Jitsi Meet API (meet.jit.si) to allow users to connect to public global rooms in addition to internal pairing.
- Signaling Bridge: Implement a 'signaling bridge' system that allows connecting RanTok users with people on other open WebRTC-based video servers.
- Global Connection Button: Add a 'Global Connection' button that toggles between the private RanTok server and public Jitsi servers to maximize the available people to chat with.

## Style Guidelines:

- The app features a light color scheme. The primary color is a vibrant blue (#2088FF), creating a dynamic and engaging feel, especially for interactive elements. This color evokes trust and communication.
- The background color is a very subtle, almost white, desaturated blue (#EEF3F7), ensuring readability and a clean, spacious look in light mode.
- The accent color is a striking purple-blue (#664DFF), used sparingly for highlights or secondary actions, providing a strong contrast and complementing the primary blue while adding depth to the visual experience.
- All text will use 'Inter', a modern grotesque sans-serif font, for its neutral, objective, and highly legible appearance, suitable for both headlines and body text to maintain a professional and minimalist aesthetic.
- Utilize minimalist line icons that are professional, universally recognizable, and consistent in style to ensure clarity and support the clean interface.
- The layout is optimized for mobile-first, featuring a vertical full-screen experience reminiscent of TikTok, with primary content (video stream) centered and essential UI elements discreetly overlaid to maximize screen real estate.
- Implement smooth and intuitive animations for transitions, especially for the 'swipe up' gesture between users, ensuring a fluid and engaging user experience that enhances interaction without distracting from the content.