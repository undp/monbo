"use client";

import {
  OutlinedInput,
  InputAdornment,
  SxProps,
  IconButton,
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import ClearIcon from "@mui/icons-material/Clear";
import { usePathname, useSearchParams } from "next/navigation";
import { debounce } from "lodash";
import { Theme } from "@emotion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { replaceSearchParam } from "@/utils/searchParams";

interface SearchBarProps {
  placeholder: string;
  ariaLabel?: string;
  style?: SxProps<Theme>;
}

export const SearchBar: React.FC<SearchBarProps> = ({
  placeholder,
  ariaLabel,
  style,
}) => {
  const { t } = useTranslation();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const [searchTerm, setSearchTerm] = useState(
    searchParams.get("search") || ""
  );
  const lastWritten = useRef(searchParams.get("search") || "");

  // The field leads while typing: the URL overwrites it only when it changed from outside
  useEffect(() => {
    const fromUrl = searchParams.get("search") || "";
    if (fromUrl === lastWritten.current) return;
    lastWritten.current = fromUrl;
    setSearchTerm(fromUrl);
  }, [searchParams]);

  // Create a memoized debounced search function
  const debouncedSearch = useMemo(
    () =>
      debounce((term: string) => {
        lastWritten.current = term;
        replaceSearchParam(pathname, searchParams, "search", term);
      }, 300),
    [pathname, searchParams]
  );

  // Clean up the debounced function on unmount
  useEffect(() => {
    return () => {
      debouncedSearch.cancel();
    };
  }, [debouncedSearch]);

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const newValue = e.target.value;
      setSearchTerm(newValue); // Update the input immediately
      debouncedSearch(newValue); // Debounce the URL update
    },
    [debouncedSearch]
  );

  const handleClear = useCallback(() => {
    setSearchTerm("");
    debouncedSearch.cancel();
    lastWritten.current = "";
    replaceSearchParam(pathname, searchParams, "search", null);
  }, [debouncedSearch, pathname, searchParams]);

  return (
    <OutlinedInput
      sx={style}
      size="small"
      placeholder={placeholder}
      inputProps={{ "aria-label": ariaLabel ?? placeholder }}
      startAdornment={
        <InputAdornment position="start">
          <SearchIcon />
        </InputAdornment>
      }
      endAdornment={
        searchTerm ? (
          <InputAdornment position="end">
            <IconButton onClick={handleClear} edge="end" aria-label={t("common:clearSearch")}>
              <ClearIcon />
            </IconButton>
          </InputAdornment>
        ) : null
      }
      onChange={handleChange}
      value={searchTerm}
    />
  );
};
