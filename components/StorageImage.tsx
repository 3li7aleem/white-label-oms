import React, { useState, useEffect } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { getSignedUrl } from '../src/dataService';

interface StorageImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
    src?: string | null;
    fallback?: string;
    fallbackLabel?: string | null;
    placeholderClassName?: string;
}

const isEmptyOrPlaceholder = (value?: string | null): boolean => {
    if (!value || !value.trim()) return true;
    const normalized = value.trim().toLowerCase();
    return normalized.includes('via.placeholder.com') || normalized === 'no-image';
};

export const StorageImage: React.FC<StorageImageProps> = ({
    src,
    fallback,
    fallbackLabel,
    placeholderClassName = '',
    className = '',
    alt,
    ...props
}) => {
    const validFallback = !isEmptyOrPlaceholder(fallback) ? fallback : null;
    const [signedUrl, setSignedUrl] = useState<string | null>(
        !isEmptyOrPlaceholder(src) ? src! : validFallback
    );
    const [hasError, setHasError] = useState(false);

    useEffect(() => {
        let isMounted = true;
        setHasError(false);

        if (isEmptyOrPlaceholder(src)) {
            setSignedUrl(validFallback);
            return () => { isMounted = false; };
        }

        const cleanSrc = src!.trim();
        if (
            !cleanSrc.startsWith('http') &&
            !cleanSrc.startsWith('data:') &&
            !cleanSrc.startsWith('/') &&
            !cleanSrc.startsWith('blob:')
        ) {
            getSignedUrl(cleanSrc)
                .then(url => {
                    if (!isMounted) return;
                    if (url && !isEmptyOrPlaceholder(url)) {
                        setSignedUrl(url);
                    } else {
                        setHasError(true);
                    }
                })
                .catch(() => {
                    if (isMounted) {
                        if (validFallback) setSignedUrl(validFallback);
                        else setHasError(true);
                    }
                });
        } else {
            setSignedUrl(cleanSrc);
        }

        return () => { isMounted = false; };
    }, [src, validFallback]);

    const handleImgError = () => {
        if (validFallback && signedUrl !== validFallback) {
            setSignedUrl(validFallback);
            return;
        }
        setHasError(true);
    };

    if (hasError || !signedUrl) {
        return (
            <div
                role="img"
                aria-label={alt || fallbackLabel || 'No image'}
                className={`w-full h-full flex flex-col items-center justify-center bg-white dark:bg-slate-800/50 text-slate-300 dark:text-slate-600 select-none ${placeholderClassName}`}
            >
                <ImageIcon className="w-7 h-7 max-w-[60%] max-h-[60%] stroke-[1.6] text-slate-300 dark:text-slate-500" />
                {fallbackLabel && (
                    <span className="mt-1 px-1 text-center text-[10px] font-semibold text-slate-400 dark:text-slate-500 leading-tight">
                        {fallbackLabel}
                    </span>
                )}
            </div>
        );
    }

    return (
        <img
            src={signedUrl}
            alt={alt}
            className={className}
            onError={handleImgError}
            loading="lazy"
            {...props}
        />
    );
};
