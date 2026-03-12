/**
 * Nano Banana marketing tool: image (NanoBanana 2) and video generation.
 * - Image: banana2api.com — text-to-image, image edit
 * - Video: nanobananavideo.com — text-to-video, image-to-video
 */
import type { MarketingToolContext, MarketingToolProvider } from "./types.js";

const IMAGE_POLL_INTERVAL_MS = 2500;
const IMAGE_POLL_MAX_MS = 90_000;
const VIDEO_POLL_INTERVAL_MS = 3000;
const VIDEO_POLL_MAX_MS = 120_000;

export interface NanoBananaImageInput {
  action: "text_to_image" | "edit_image";
  prompt: string;
  /** 1:1, 16:9, 9:16, 4:3, 3:4, etc. Default 1:1 */
  aspect_ratio?: string;
  /** 1k, 2k, 4k. Default 1k */
  resolution?: string;
  /** For edit_image: image URLs to edit */
  images?: string[];
}

export interface NanoBananaVideoInput {
  action: "text_to_video" | "image_to_video";
  prompt: string;
  /** 480p, 720p, 1080p. Default 720p */
  resolution?: string;
  /** 3–12 seconds. Default 5 */
  duration?: number;
  /** 16:9, 9:16, etc. Default 16:9 */
  aspect_ratio?: string;
  /** For image_to_video: image URLs */
  image_urls?: string[];
}

export type NanoBananaInput = NanoBananaImageInput | NanoBananaVideoInput;

export interface NanoBananaImageOutput {
  type: "image";
  image_urls: string[];
  task_id: string;
  consumed_credits?: number;
}

export interface NanoBananaVideoOutput {
  type: "video";
  video_url: string;
  thumbnail_url?: string;
  video_id: number;
  credits_used?: number;
}

export type NanoBananaOutput = NanoBananaImageOutput | NanoBananaVideoOutput;

function isImageInput(input: NanoBananaInput): input is NanoBananaImageInput {
  return input.action === "text_to_image" || input.action === "edit_image";
}

async function generateImage(
  apiKey: string,
  input: NanoBananaImageInput
): Promise<NanoBananaImageOutput> {
  const body: Record<string, unknown> = {
    prompt: input.prompt,
    type: input.action === "edit_image" ? "edit" : "text-to-image",
    aspect_ratio: input.aspect_ratio ?? "1:1",
    resolution: input.resolution ?? "1k",
  };
  if (input.action === "edit_image" && input.images?.length) {
    body.images = input.images;
  }

  const res = await fetch("https://banana2api.com/api/generate", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const data = (await res.json()) as {
    code?: number;
    message?: string;
    data?: { task_id?: string; type?: string; status?: string };
  };

  if (res.status === 402) {
    throw new Error("NanoBanana: insufficient credits. Top up at banana2api.com/pricing");
  }
  if (!res.ok || data.code !== 200) {
    throw new Error(
      `NanoBanana image API error (${res.status}): ${data.message ?? res.statusText}`
    );
  }

  const taskId = data.data?.task_id;
  if (!taskId) {
    throw new Error("NanoBanana: no task_id in response");
  }

  const start = Date.now();
  while (Date.now() - start < IMAGE_POLL_MAX_MS) {
    await new Promise((r) => setTimeout(r, IMAGE_POLL_INTERVAL_MS));
    const statusRes = await fetch(
      `https://banana2api.com/api/status?task_id=${encodeURIComponent(taskId)}`,
      {
        headers: { Authorization: `Bearer ${apiKey}` },
      }
    );
    const statusData = (await statusRes.json()) as {
      code?: number;
      data?: {
        status?: string;
        response?: string[];
        consumed_credits?: number;
      };
    };

    if (!statusRes.ok) {
      throw new Error(
        `NanoBanana status error (${statusRes.status}): ${JSON.stringify(statusData)}`
      );
    }

    const status = statusData.data?.status;
    if (status === "SUCCESS") {
      const urls = statusData.data?.response ?? [];
      return {
        type: "image",
        image_urls: urls,
        task_id: taskId,
        consumed_credits: statusData.data?.consumed_credits,
      };
    }
    if (status === "FAILED" || status === "ERROR") {
      throw new Error("NanoBanana image generation failed");
    }
  }

  throw new Error("NanoBanana image generation timed out");
}

async function generateVideo(
  apiKey: string,
  input: NanoBananaVideoInput
): Promise<NanoBananaVideoOutput> {
  const baseUrl = "https://nanobananavideo.com/api/v1";
  const body: Record<string, unknown> = {
    prompt: input.prompt,
    resolution: input.resolution ?? "720p",
    duration: Math.min(12, Math.max(3, input.duration ?? 5)),
    aspect_ratio: input.aspect_ratio ?? "16:9",
  };

  let videoId: number;
  if (input.action === "image_to_video" && input.image_urls?.length) {
    body.image_urls = input.image_urls;
    const res = await fetch(`${baseUrl}/image-to-video.php`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": apiKey,
      },
      body: JSON.stringify(body),
    });
    const data = (await res.json()) as {
      success?: boolean;
      video_id?: number;
      video_url?: string;
      error?: string;
    };
    if (!data.success || data.video_id == null) {
      throw new Error(
        `NanoBanana video API error: ${data.error ?? res.statusText}`
      );
    }
    if (data.video_url) {
      return {
        type: "video",
        video_url: data.video_url,
        video_id: data.video_id,
      };
    }
    videoId = data.video_id;
  } else {
    const res = await fetch(`${baseUrl}/text-to-video.php`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": apiKey,
      },
      body: JSON.stringify(body),
    });
    const data = (await res.json()) as {
      success?: boolean;
      video_id?: number;
      video_url?: string;
      thumbnail_url?: string;
      credits_used?: number;
      error?: string;
    };
    if (!data.success || data.video_id == null) {
      throw new Error(
        `NanoBanana video API error: ${data.error ?? res.statusText}`
      );
    }
    if (data.video_url) {
      return {
        type: "video",
        video_url: data.video_url,
        thumbnail_url: data.thumbnail_url,
        video_id: data.video_id,
        credits_used: data.credits_used,
      };
    }
    videoId = data.video_id;
  }

  const start = Date.now();
  while (Date.now() - start < VIDEO_POLL_MAX_MS) {
    await new Promise((r) => setTimeout(r, VIDEO_POLL_INTERVAL_MS));
    const statusRes = await fetch(
      `${baseUrl}/video-status.php?video_id=${videoId}`,
      {
        headers: { "X-API-Key": apiKey },
      }
    );
    const statusData = (await statusRes.json()) as {
      success?: boolean;
      status?: string;
      video_url?: string;
      thumbnail_url?: string;
      credits_used?: number;
      error?: string;
    };

    if (!statusData.success && statusData.error) {
      throw new Error(`NanoBanana video failed: ${statusData.error}`);
    }

    const status = statusData.status;
    if (status === "completed") {
      return {
        type: "video",
        video_url: statusData.video_url ?? "",
        thumbnail_url: statusData.thumbnail_url,
        video_id: videoId,
        credits_used: statusData.credits_used,
      };
    }
    if (status === "failed") {
      throw new Error("NanoBanana video generation failed");
    }
  }

  throw new Error("NanoBanana video generation timed out");
}

export const nanobananaTool: MarketingToolProvider<
  NanoBananaInput,
  NanoBananaOutput
> = {
  id: "nanobanana",
  label: "Nano Banana (Image & Video)",
  async execute(context: MarketingToolContext, input: NanoBananaInput) {
    if (isImageInput(input)) {
      const apiKey = context.secrets?.["NANOBANANA_IMAGE_API_KEY"];
      if (!apiKey) {
        throw new Error(
          "NANOBANANA_IMAGE_API_KEY not configured. Add it in Marketing → API Management. Get key at banana2api.com"
        );
      }
      return generateImage(apiKey, input);
    }

    const apiKey = context.secrets?.["NANOBANANA_VIDEO_API_KEY"];
    if (!apiKey) {
      throw new Error(
        "NANOBANANA_VIDEO_API_KEY not configured. Add it in Marketing → API Management. Get key at nanobananavideo.com"
      );
    }
    return generateVideo(apiKey, input);
  },
};
