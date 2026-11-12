<?php

declare(strict_types=1);

namespace Yinghua\DTO;

/** 日期未提供時沿用已保存日期；明確傳入空值時清除日期。 */
readonly class TripRouteApplyInput
{
    public function __construct(
        public string $routeId,
        public int $version,
        public bool $hasTripDate,
        public ?string $tripDate,
    ) {}

    /** @param array<string,mixed> $values */
    public static function from(array $values): self
    {
        $input = new Input($values);
        $input->only(['version', 'routeId', 'tripDate']);

        return new self(
            ContentFields::uuid($input->text('routeId', 36, 36), 'routeId'),
            $input->positiveInt('version'),
            array_key_exists('tripDate', $values),
            ($values['tripDate'] ?? null) === null ? null : ContentFields::date($input->optionalText('tripDate', 10), 'tripDate'),
        );
    }
}
